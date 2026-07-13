export type ProjectPriorityModelId = 'rice' | 'ice' | 'wsjf' | 'cost_benefit' | 'weighted';
export type ProjectPriorityReviewStatus = 'ready' | 'needs_review' | 'blocked';
export type ProjectPriorityFindingSeverity = 'info' | 'warning' | 'error';
export type ProjectPriorityProjectTypeLabel = '规模' | 'UE' | '合规' | '基建' | 'AI自动化';
export type ProjectPriorityFieldKey =
  | 'reach'
  | 'impact'
  | 'confidence'
  | 'effort'
  | 'ease'
  | 'businessValue'
  | 'timeCriticality'
  | 'riskReduction'
  | 'jobSize'
  | 'expectedBenefit'
  | 'implementationCost'
  | 'strategicAlignment';

/**
 * 可编辑权重（Productboard 式「加权评分」的核心）：把每个价值驱动项按权重线性加权求和。
 * 关键约束——权重只对「加法型」模型（weighted）改变相对排名；对乘法型模型（RICE/ICE：所有条目同乘一个常数）
 * 不改变顺序，因此不暴露权重。缺省全部为 1（等权），与不传权重时行为一致，保证零回归。
 */
export type ProjectPriorityWeights = Partial<Record<ProjectPriorityFieldKey, number>>;

// weighted 模型的价值驱动项（加法项）及其缺省等权。effort 作分母，不计入价值权重。
export const WEIGHTED_MODEL_VALUE_DRIVERS: ProjectPriorityFieldKey[] = [
  'businessValue',
  'strategicAlignment',
  'timeCriticality',
  'riskReduction',
];

export function defaultProjectPriorityWeights(modelId: ProjectPriorityModelId): ProjectPriorityWeights {
  if (modelId !== 'weighted') {
    return {};
  }

  return WEIGHTED_MODEL_VALUE_DRIVERS.reduce<ProjectPriorityWeights>((weights, key) => {
    weights[key] = 1;
    return weights;
  }, {});
}

const readWeight = (weights: ProjectPriorityWeights | undefined, key: ProjectPriorityFieldKey): number => {
  const value = weights?.[key];
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 1;
};

export interface ProjectPriorityFieldDefinition {
  key: ProjectPriorityFieldKey;
  label: string;
  description: string;
  unit?: string;
  min?: number;
  max?: number;
}

export interface ProjectPriorityModelDefinition {
  id: ProjectPriorityModelId;
  label: string;
  shortLabel: string;
  description: string;
  formulaLabel: string;
  valueAxisLabel: string;
  effortAxisLabel: string;
  fields: ProjectPriorityFieldDefinition[];
}

export interface ProjectPriorityItem {
  id: string;
  channelId: string;
  title: string;
  owner: string;
  status: 'draft' | 'submitted' | 'approved' | 'deferred';
  modelId: ProjectPriorityModelId;
  projectTypes?: ProjectPriorityProjectTypeLabel[];
  strategicTarget?: string;
  marketResearch?: string;
  competitorResearch?: string;
  userInterviewSummary?: string;
  marketOpportunity?: string;
  userResearch?: string;
  currentDataAnalysis?: string;
  problem: string;
  goal: string;
  targetUsers: string;
  expectedOutcome: string;
  scope?: string;
  nonGoals?: string;
  assumptions: string[];
  implementationStrategy: string;
  completionCriteria: string;
  risks?: string[];
  processGoals?: ProjectInitiationProcessGoal[];
  milestones?: ProjectInitiationMilestone[];
  evidenceRefs: string[];
  inputs: Partial<Record<ProjectPriorityFieldKey, number>>;
  /**
   * ⑥：无损晋升的来源立项快照 id（Aha! 式「晋升保留与原记录的链接」）。由立项快照晋升成优先级项时写入，
   * 让立项 → 项目的转化可反向溯源；手工新建的项目项没有此字段。
   */
  sourceInitiationId?: string;
  /**
   * 项目所属的必赢战役 id（战略 → 组合的自上而下链接）。在战役下新建项目、或在项目上关联战役时写入。
   * 若战略下暂无战役，可只关联到战略本身（linkedStrategyId），此字段留空。
   */
  linkedBetId?: string;
  /** 项目所属的战略 id（无必赢战役时的兜底关联，或与 linkedBetId 一同写入以便回溯到战略）。 */
  linkedStrategyId?: string;
}

export interface ProjectInitiationProcessGoal {
  stage: string;
  objective: string;
  label: string;
}

export interface ProjectInitiationMilestone {
  timeframe: string;
  title: string;
  outcome: string;
  owner: string;
}

export interface ProjectPriorityScore {
  score: number;
  valueAxis: number;
  effortAxis: number;
  confidence: number;
  formulaLabel: string;
  breakdown: Array<{
    label: string;
    value: number;
  }>;
}

export interface RankedProjectPriorityItem {
  item: ProjectPriorityItem;
  rank: number;
  score: ProjectPriorityScore;
  review: ProjectPriorityReview;
}

export interface ProjectPriorityReviewFinding {
  severity: ProjectPriorityFindingSeverity;
  field: string;
  title: string;
  guidance: string;
}

export interface ProjectPriorityReview {
  status: ProjectPriorityReviewStatus;
  findings: ProjectPriorityReviewFinding[];
  nextAction: string;
}

export interface ProjectPriorityMatrixPoint {
  id: string;
  label: string;
  modelId: ProjectPriorityModelId;
  score: number;
  xPercent: number;
  yPercent: number;
  quadrant: 'quick_win' | 'strategic_bet' | 'low_yield' | 'reframe';
  reviewStatus: ProjectPriorityReviewStatus;
}

export type ProjectInitiationBriefSectionKey =
  | 'marketOpportunity'
  | 'userResearch'
  | 'currentDataAnalysis'
  | 'problem'
  | 'businessGoal'
  | 'scope'
  | 'assumptions'
  | 'risks'
  | 'acceptance';

export interface ProjectInitiationBriefSection {
  key: ProjectInitiationBriefSectionKey;
  label: string;
  value: string;
  aiPrompt: string;
  evidenceRefs: string[];
}

export interface ProjectInitiationBrief {
  projectId: string;
  title: string;
  status: ProjectPriorityItem['status'];
  readinessScore: number;
  sections: ProjectInitiationBriefSection[];
  markdown: string;
}

export type ProjectManagementScenarioKey =
  | 'strategy'
  | 'roadmap'
  | 'feasibility'
  | 'overview'
  | 'priority'
  | 'intake'
  | 'handoff'
  | 'monitoring'
  | 'analysis'
  | 'iteration'
  | 'learning';

export type ProjectManagementScenarioGroupKey = 'strategy' | 'portfolio' | 'execution' | 'retrospective';

export interface ProjectManagementScenarioTab {
  key: ProjectManagementScenarioKey;
  label: string;
  description: string;
  group: ProjectManagementScenarioGroupKey;
}

export interface ProjectManagementScenarioGroup {
  key: ProjectManagementScenarioGroupKey;
  label: string;
}

export interface GroupedProjectManagementScenarioTabs extends ProjectManagementScenarioGroup {
  tabs: ProjectManagementScenarioTab[];
}

export const projectManagementScenarioTabs: ProjectManagementScenarioTab[] = [
  { key: 'strategy', label: '战略拆解', description: '把战略拆成必赢战役并关联机会', group: 'strategy' },
  { key: 'roadmap', label: '路线图', description: '把战役排进季度泳道并理清依赖', group: 'strategy' },
  { key: 'feasibility', label: '可行性', description: '四维评估候选并决定是否立项', group: 'strategy' },
  { key: 'overview', label: '项目总览', description: '状态、进展和资源风险', group: 'portfolio' },
  { key: 'priority', label: '优先级管理', description: '排序、矩阵和组合判断', group: 'portfolio' },
  { key: 'intake', label: '立项管理', description: '补齐材料并进入评审池', group: 'portfolio' },
  { key: 'handoff', label: '项目跟进', description: '进展、风险和交接回写（含数据分析）', group: 'execution' },
  { key: 'monitoring', label: '执行监控', description: '看在执行项目的健康、偏差与告警', group: 'execution' },
  { key: 'learning', label: '复盘管理', description: '沉淀结果和假设', group: 'retrospective' },
];

// 飞轮四阶段的顺序与展示标签集中在此，供侧栏分组小标题和选择器复用。
export const projectManagementScenarioGroups: ProjectManagementScenarioGroup[] = [
  { key: 'strategy', label: '战略' },
  { key: 'portfolio', label: '组合' },
  { key: 'execution', label: '执行' },
  { key: 'retrospective', label: '复盘' },
];

/**
 * 把扁平且已按漏斗排序的场景标签，按四个飞轮阶段分组。
 * 组顺序取自 projectManagementScenarioGroups；组内保持原有标签顺序（仅加分组边界，不重排）。
 */
export function groupProjectManagementScenarioTabs(): GroupedProjectManagementScenarioTabs[] {
  return projectManagementScenarioGroups.map((group) => ({
    ...group,
    tabs: projectManagementScenarioTabs.filter((tab) => tab.group === group.key),
  }));
}

/**
 * 项目生命周期动线（讨论·BRD → 申请立项 → … 8 段）描述的是「一个具体项目从想法走到复盘」的推进态。
 * 战略层三页（战略拆解 / 路线图 / 可行性）谈的还是「战略 → 必赢战役 → 可行性判断」，此时尚无具体项目，
 * 这条 spine 在这里没有对应对象，只是噪音——因此仅在非战略组的场景（组合 / 执行 / 复盘）展示。
 * 未知的 scenario 键按「展示」处理，避免因新增场景漏配而误藏动线。
 */
export function shouldShowProjectLifecycleSpineForScenario(scenario: ProjectManagementScenarioKey): boolean {
  const tab = projectManagementScenarioTabs.find((candidate) => candidate.key === scenario);
  if (tab?.group === 'strategy') return false;
  // 优先级 / 立项 / 复盘：这条动线在这三处是噪音（选型/立项/复盘各自有更聚焦的头部），去掉。
  if (scenario === 'priority' || scenario === 'intake' || scenario === 'learning') return false;
  return true;
}

export interface ProjectManagementSummary {
  total: number;
  readyForReview: number;
  blockedOrNeedsRevision: number;
  approved: number;
  resourcePressureLabel: string;
}

export interface ProjectManagementAiInsight {
  id: string;
  stage: 'portfolio' | 'intake' | 'scoring' | 'decision' | 'handoff' | 'learning';
  tone: 'info' | 'warning' | 'success';
  title: string;
  detail: string;
  evidenceRefs: string[];
}

export interface ProjectInitiationPrecheck {
  projectTypeLabels: ProjectPriorityProjectTypeLabel[];
  decisionSummary: string;
  riskFlags: string[];
  recommendedGate: string;
  benefit: {
    levelLabel: string;
    score: number;
    confidenceLabel: string;
    timeframeLabel: string;
    expression: string;
  };
  strategicSupport: {
    levelLabel: string;
    strategyScore: number;
    performanceScore: number;
    summary: string;
  };
  evidenceSupport: {
    levelLabel: string;
    dataAnalysisLabel: string;
    marketResearchLabel: string;
    competitorResearchLabel: string;
    userInterviewLabel: string;
    summary: string;
  };
  processGoals: ProjectInitiationProcessGoal[];
  milestones: ProjectInitiationMilestone[];
}

export interface ProjectManagementIntakeQueueItem {
  id: string;
  title: string;
  owner: string;
  reviewStatus: ProjectPriorityReviewStatus;
  recommendedAction: string;
  missingFields: string[];
  precheck: ProjectInitiationPrecheck;
}

export interface ProjectManagementDecisionQueueItem {
  id: string;
  title: string;
  rank: number;
  score: number;
  decisionBrief: string;
  reviewerQuestion: string;
}

export interface ProjectManagementHandoffReadinessItem {
  id: string;
  title: string;
  packageStatus: 'ready_to_prepare' | 'needs_revision' | 'approved_draft';
  blockers: string[];
  nextAction: string;
}

export interface ProjectManagementOutcomeLearningItem {
  id: string;
  title: string;
  expectedMetric: string;
  currentProjection: string;
  aiRetrospectiveDraft: string;
}

export interface ProjectManagementScenarioModel {
  summary: ProjectManagementSummary;
  aiInsights: ProjectManagementAiInsight[];
  intakeQueue: ProjectManagementIntakeQueueItem[];
  decisionQueue: ProjectManagementDecisionQueueItem[];
  handoffReadiness: ProjectManagementHandoffReadinessItem[];
  outcomeLearning: ProjectManagementOutcomeLearningItem[];
}

export const projectPriorityModels: ProjectPriorityModelDefinition[] = [
  {
    id: 'rice',
    label: 'RICE',
    shortLabel: 'RICE',
    description: '用覆盖人数、单人影响、信心和投入估算总影响效率。',
    formulaLabel: 'Reach x Impact x Confidence / Effort',
    valueAxisLabel: 'Reach x Impact x Confidence',
    effortAxisLabel: 'Effort',
    fields: [
      {
        key: 'reach',
        label: 'Reach / quarter',
        description: '一个季度内预计影响的客户、账号、交易或内部用户数量。',
        min: 0,
      },
      {
        key: 'impact',
        label: 'Impact',
        description: '对单个目标对象的影响强度，建议使用 0.25、0.5、1、2、3。',
        min: 0,
        max: 3,
      },
      {
        key: 'confidence',
        label: 'Confidence',
        description: '对覆盖、影响和投入估算的信心。输入 0.8 或 80 都会按 80% 处理。',
        min: 0,
        max: 1,
      },
      {
        key: 'effort',
        label: 'Effort',
        description: '产品、设计、研发和验证总投入。',
        unit: 'person-month',
        min: 0.1,
      },
    ],
  },
  {
    id: 'ice',
    label: 'ICE',
    shortLabel: 'ICE',
    description: '用影响、信心和易实现度相乘，做轻量快速的相对排序。',
    formulaLabel: 'Impact x Confidence x Ease',
    valueAxisLabel: 'Impact x Confidence',
    effortAxisLabel: 'Ease（越易越靠前）',
    fields: [
      {
        key: 'impact',
        label: 'Impact',
        description: '若做成，对目标的影响强度，建议 0–10。',
        min: 0,
        max: 10,
      },
      {
        key: 'confidence',
        label: 'Confidence',
        description: '对影响和易实现度估算的信心。输入 0.8 或 80 都按 80% 处理。',
        min: 0,
        max: 1,
      },
      {
        key: 'ease',
        label: 'Ease',
        description: '实现的容易程度，建议 0–10；越大越容易、越靠前。',
        min: 0,
        max: 10,
      },
    ],
  },
  {
    id: 'wsjf',
    label: 'WSJF',
    shortLabel: 'WSJF',
    description: '用延迟成本除以工作大小，辅助排序经济价值最高的下一项工作。',
    formulaLabel: '(Business value + Time criticality + Risk reduction) / Job size',
    valueAxisLabel: 'Cost of delay',
    effortAxisLabel: 'Job size',
    fields: [
      {
        key: 'businessValue',
        label: 'Business value',
        description: '用户价值、商业收益或战略价值的相对评分。',
        min: 0,
      },
      {
        key: 'timeCriticality',
        label: 'Time criticality',
        description: '延迟交付对窗口期、客户承诺或风险的影响。',
        min: 0,
      },
      {
        key: 'riskReduction',
        label: 'Risk reduction',
        description: '风险降低或机会使能价值。',
        min: 0,
      },
      {
        key: 'jobSize',
        label: 'Job size',
        description: '相对工作大小或实现复杂度。',
        min: 0.1,
      },
    ],
  },
  {
    id: 'cost_benefit',
    label: '成本收益',
    shortLabel: '成本收益',
    description: '把预期收益、战略一致性、实现成本和信心合成为本地评分。',
    formulaLabel: '(Benefit + Strategic alignment - Cost) x Confidence',
    valueAxisLabel: 'Benefit + strategic alignment',
    effortAxisLabel: 'Implementation cost',
    fields: [
      {
        key: 'expectedBenefit',
        label: 'Expected benefit',
        description: '收益、效率提升、风险下降或收入影响的相对评分。',
        min: 0,
      },
      {
        key: 'implementationCost',
        label: 'Implementation cost',
        description: '实现成本、机会成本和复杂度的合成评分。',
        min: 0,
      },
      {
        key: 'strategicAlignment',
        label: 'Strategic alignment',
        description: '与当前战略主题、OKR 或管理层关注点的一致程度。',
        min: 0,
      },
      {
        key: 'confidence',
        label: 'Confidence',
        description: '对收益、成本和战略一致性估算的信心。',
        min: 0,
        max: 1,
      },
    ],
  },
  {
    id: 'weighted',
    label: '加权评分',
    shortLabel: '加权',
    description: '把多个价值驱动项按可编辑权重加权求和，再除以投入——权重可按当期战略调。',
    formulaLabel: '(Σ 权重 x 价值驱动) / Effort',
    valueAxisLabel: '加权价值合计',
    effortAxisLabel: 'Effort',
    fields: [
      {
        key: 'businessValue',
        label: 'Business value',
        description: '用户价值 / 商业收益的相对评分。',
        min: 0,
      },
      {
        key: 'strategicAlignment',
        label: 'Strategic alignment',
        description: '与当前战略主题、OKR 或管理层关注点的一致程度。',
        min: 0,
      },
      {
        key: 'timeCriticality',
        label: 'Time criticality',
        description: '延迟交付对窗口期、客户承诺或风险的影响。',
        min: 0,
      },
      {
        key: 'riskReduction',
        label: 'Risk reduction',
        description: '风险降低或机会使能价值。',
        min: 0,
      },
      {
        key: 'effort',
        label: 'Effort',
        description: '产品、设计、研发和验证总投入。',
        unit: 'person-month',
        min: 0.1,
      },
    ],
  },
];

const measurablePattern = /(\d|%|>=|<=|>|<|q[1-4]|quarter|month|week|day|日|周|月|季度|提升|降低|减少|达到)/i;

const clamp = (value: number, min = 0, max = 100) => Math.min(Math.max(value, min), max);

const readInput = (item: ProjectPriorityItem, key: ProjectPriorityFieldKey, fallback = 0) => {
  const value = item.inputs[key];

  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
};

const normalizeConfidence = (value: number | undefined) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 1;
  }

  return clamp(value > 1 ? value / 100 : value, 0, 1);
};

const hasMeaningfulText = (value: string | undefined, minLength = 24) => (value ?? '').trim().length >= minLength;

const joinListForBrief = (values: string[] | undefined, fallback: string) => {
  const cleanValues = values?.map((value) => value.trim()).filter(Boolean) ?? [];

  return cleanValues.length > 0 ? cleanValues.join('\n') : fallback;
};

export const getProjectPriorityModel = (modelId: ProjectPriorityModelId): ProjectPriorityModelDefinition =>
  projectPriorityModels.find((model) => model.id === modelId) ?? projectPriorityModels[0];

export function calculateProjectPriorityScore(
  item: ProjectPriorityItem,
  modelId: ProjectPriorityModelId = item.modelId,
  weights?: ProjectPriorityWeights,
): ProjectPriorityScore {
  const model = getProjectPriorityModel(modelId);

  if (modelId === 'ice') {
    const impact = readInput(item, 'impact');
    const confidence = normalizeConfidence(readInput(item, 'confidence', 1));
    const ease = clamp(readInput(item, 'ease', 5), 0, 10);
    const valueAxis = impact * confidence;
    // 易实现度越高，投入越低：把 0–10 的 ease 线性反转成 1–11 的“难度”作为投入轴，供矩阵定位。
    const effortAxis = clamp(11 - ease, 1, 11);

    return {
      score: valueAxis * ease,
      valueAxis,
      effortAxis,
      confidence,
      formulaLabel: model.formulaLabel,
      breakdown: [
        { label: 'Impact', value: impact },
        { label: 'Confidence', value: confidence },
        { label: 'Ease', value: ease },
      ],
    };
  }

  if (modelId === 'weighted') {
    const drivers = WEIGHTED_MODEL_VALUE_DRIVERS.map((key) => ({
      key,
      raw: readInput(item, key),
      weight: readWeight(weights, key),
    }));
    const effort = Math.max(readInput(item, 'effort', 1), 0.1);
    const valueAxis = drivers.reduce((sum, driver) => sum + driver.weight * driver.raw, 0);

    return {
      score: valueAxis / effort,
      valueAxis,
      effortAxis: effort,
      confidence: 1,
      formulaLabel: model.formulaLabel,
      breakdown: [
        ...drivers.map((driver) => ({
          label: `${driver.key} x${driver.weight}`,
          value: driver.raw,
        })),
        { label: 'Effort', value: effort },
      ],
    };
  }

  if (modelId === 'wsjf') {
    const businessValue = readInput(item, 'businessValue');
    const timeCriticality = readInput(item, 'timeCriticality');
    const riskReduction = readInput(item, 'riskReduction');
    const jobSize = Math.max(readInput(item, 'jobSize', 1), 0.1);
    const valueAxis = businessValue + timeCriticality + riskReduction;

    return {
      score: valueAxis / jobSize,
      valueAxis,
      effortAxis: jobSize,
      confidence: 1,
      formulaLabel: model.formulaLabel,
      breakdown: [
        { label: 'Business value', value: businessValue },
        { label: 'Time criticality', value: timeCriticality },
        { label: 'Risk reduction', value: riskReduction },
        { label: 'Job size', value: jobSize },
      ],
    };
  }

  if (modelId === 'cost_benefit') {
    const expectedBenefit = readInput(item, 'expectedBenefit');
    const implementationCost = readInput(item, 'implementationCost');
    const strategicAlignment = readInput(item, 'strategicAlignment');
    const confidence = normalizeConfidence(readInput(item, 'confidence', 1));
    const valueAxis = expectedBenefit + strategicAlignment;

    return {
      score: (valueAxis - implementationCost) * confidence,
      valueAxis,
      effortAxis: implementationCost,
      confidence,
      formulaLabel: model.formulaLabel,
      breakdown: [
        { label: 'Expected benefit', value: expectedBenefit },
        { label: 'Strategic alignment', value: strategicAlignment },
        { label: 'Implementation cost', value: implementationCost },
        { label: 'Confidence', value: confidence },
      ],
    };
  }

  const reach = readInput(item, 'reach');
  const impact = readInput(item, 'impact');
  const confidence = normalizeConfidence(readInput(item, 'confidence', 1));
  const effort = Math.max(readInput(item, 'effort', 1), 0.1);
  const valueAxis = reach * impact * confidence;

  return {
    score: valueAxis / effort,
    valueAxis,
    effortAxis: effort,
    confidence,
    formulaLabel: model.formulaLabel,
    breakdown: [
      { label: 'Reach', value: reach },
      { label: 'Impact', value: impact },
      { label: 'Confidence', value: confidence },
      { label: 'Effort', value: effort },
    ],
  };
}

export function reviewProjectPriorityItem(
  item: ProjectPriorityItem,
  modelId: ProjectPriorityModelId = item.modelId,
): ProjectPriorityReview {
  const score = calculateProjectPriorityScore(item, modelId);
  const findings: ProjectPriorityReviewFinding[] = [];

  if (item.problem.trim().length < 20) {
    findings.push({
      severity: 'error',
      field: 'problem',
      title: '问题定义不足',
      guidance: '补充当前痛点、受影响对象和为什么必须现在处理。',
    });
  }

  if (item.goal.trim().length < 24 || !measurablePattern.test(item.goal)) {
    findings.push({
      severity: 'warning',
      field: 'goal',
      title: '目标需要更可度量',
      guidance: '把目标改写成包含指标、目标值和时间窗口的句子。',
    });
  }

  if (item.assumptions.filter((assumption) => assumption.trim().length > 0).length === 0) {
    findings.push({
      severity: 'error',
      field: 'assumptions',
      title: '核心假设缺失',
      guidance: '至少列出一个需要验证的用户、技术、收益或交付假设。',
    });
  }

  if (item.implementationStrategy.trim().length < 40) {
    findings.push({
      severity: 'warning',
      field: 'implementationStrategy',
      title: '实现策略过于粗略',
      guidance: '补充首个里程碑、依赖团队、风险处理和可回滚路径。',
    });
  }

  if (item.completionCriteria.trim().length < 20 || !measurablePattern.test(item.completionCriteria)) {
    findings.push({
      severity: 'error',
      field: 'completionCriteria',
      title: '完成标准不可验收',
      guidance: '定义可被运营或管理者直接验收的指标阈值、日期或质量门。',
    });
  }

  if (score.valueAxis > 100 && item.evidenceRefs.length === 0) {
    findings.push({
      severity: 'warning',
      field: 'evidenceRefs',
      title: '高价值估算缺少证据',
      guidance: '关联频道消息、CRM 切片、用户访谈、扫描结果或历史交付证据。',
    });
  }

  if (score.confidence < 0.5 && score.effortAxis >= 5) {
    findings.push({
      severity: 'warning',
      field: 'confidence',
      title: '高投入低信心',
      guidance: '先拆出低成本验证实验，或要求负责人补充成本估算依据。',
    });
  }

  const hasError = findings.some((finding) => finding.severity === 'error');
  const status: ProjectPriorityReviewStatus = hasError
    ? 'blocked'
    : findings.some((finding) => finding.severity === 'warning')
      ? 'needs_review'
      : 'ready';

  return {
    status,
    findings,
    nextAction:
      status === 'ready'
        ? '材料已足够进入优先级评审。'
        : status === 'blocked'
          ? '先补齐阻塞字段，再重新提交优先级评审。'
          : '根据建议修订后可进入管理者排序讨论。',
  };
}

export function reviewProjectInitiationBrief(item: ProjectPriorityItem): ProjectPriorityReview & { readinessScore: number } {
  const findings: ProjectPriorityReviewFinding[] = [];

  if (!hasMeaningfulText(item.marketOpportunity, 30)) {
    findings.push({
      severity: 'error',
      field: 'marketOpportunity',
      title: '市场机会不清晰',
      guidance: '说明市场窗口、业务机会、竞品或渠道变化，以及为什么现在需要立项。',
    });
  }

  if (!hasMeaningfulText(item.userResearch, 30)) {
    findings.push({
      severity: 'error',
      field: 'userResearch',
      title: '用户调研证据不足',
      guidance: '补充用户访谈、客户反馈、销售/运营观察或目标用户画像。',
    });
  }

  if (!hasMeaningfulText(item.currentDataAnalysis, 30) || !measurablePattern.test(item.currentDataAnalysis ?? '')) {
    findings.push({
      severity: 'error',
      field: 'currentDataAnalysis',
      title: '当前数据分析缺少量化依据',
      guidance: '补充当前规模、转化、成本、风险或效率指标，至少包含一个可追踪数字。',
    });
  }

  if (!hasMeaningfulText(item.problem, 20)) {
    findings.push({
      severity: 'error',
      field: 'problem',
      title: '业务问题定义不足',
      guidance: '描述受影响对象、现状痛点、业务影响和不处理的代价。',
    });
  }

  if (!hasMeaningfulText(item.goal, 24) || !measurablePattern.test(item.goal)) {
    findings.push({
      severity: 'warning',
      field: 'goal',
      title: '业务目标需要量化',
      guidance: '把目标写成指标、目标值和时间窗口，便于进入优先级评审。',
    });
  }

  if (!hasMeaningfulText(item.scope, 24)) {
    findings.push({
      severity: 'warning',
      field: 'scope',
      title: '范围边界需要明确',
      guidance: '补充本次做什么、不做什么、依赖谁，避免评审时范围漂移。',
    });
  }

  if ((item.evidenceRefs.length ?? 0) < 2) {
    findings.push({
      severity: 'warning',
      field: 'evidenceRefs',
      title: '证据引用偏少',
      guidance: '至少关联市场、用户或数据中的两类证据，便于评审追溯。',
    });
  }

  const blockingCount = findings.filter((finding) => finding.severity === 'error').length;
  const warningCount = findings.filter((finding) => finding.severity === 'warning').length;
  const readinessScore = clamp(100 - blockingCount * 24 - warningCount * 10, 0, 100);
  const status: ProjectPriorityReviewStatus =
    blockingCount > 0 ? 'blocked' : warningCount > 0 ? 'needs_review' : 'ready';

  return {
    status,
    findings,
    readinessScore,
    nextAction:
      status === 'ready'
        ? 'AI 已将业务需求文档修正到可进入评审池的状态。'
        : status === 'blocked'
          ? '先让 AI 补齐市场机会、用户调研和当前数据分析，再进入评审池。'
          : '建议补足证据引用和范围边界后进入评审池。',
  };
}

export function applyProjectInitiationAiRevision(item: ProjectPriorityItem): ProjectPriorityItem {
  const targetUsers = item.targetUsers.trim() || '目标用户与业务负责人';
  const completionCriteria = item.completionCriteria.trim() || item.goal.trim() || '等待负责人确认验收指标';
  const evidenceRefs = Array.from(
    new Set([
      ...item.evidenceRefs,
      `channel:${item.channelId}`,
      `ai-brief:${item.id}`,
      `analytics:${item.id}`,
    ]),
  );

  return updateProjectPriorityItem(item, {
    marketOpportunity: hasMeaningfulText(item.marketOpportunity, 30)
      ? item.marketOpportunity
      : `${item.title} 对应的市场机会来自当前业务窗口、渠道效率和客户体验共同变化：如果继续依赖人工判断，机会响应会被低价值事项稀释；若在本季度立项，可优先捕捉高价值需求并降低协同成本。`,
    userResearch: hasMeaningfulText(item.userResearch, 30)
      ? item.userResearch
      : `AI 汇总频道讨论、运营反馈和一线访谈后认为，${targetUsers} 的核心诉求是更快识别高价值对象、减少重复沟通，并在评审前获得清晰的取舍依据。`,
    currentDataAnalysis:
      hasMeaningfulText(item.currentDataAnalysis, 30) && measurablePattern.test(item.currentDataAnalysis ?? '')
        ? item.currentDataAnalysis
        : `当前基线显示该项目预计覆盖 ${Math.round(calculateProjectPriorityScore(item).valueAxis || 100)} 个影响单位，完成标准为「${completionCriteria}」。AI 建议在评审池持续追踪覆盖量、转化率、处理时长和异常率。`,
    scope: hasMeaningfulText(item.scope, 24)
      ? item.scope
      : `本次范围聚焦 ${targetUsers} 的关键流程、证据聚合、优先级排序和最小可验证闭环；暂不扩展到完整执行排期、绩效结算或跨系统最终权限变更。`,
    nonGoals: hasMeaningfulText(item.nonGoals, 12)
      ? item.nonGoals
      : '不在立项阶段承诺完整交付排期，不替代 DeliveryHub 的项目执行真相，不绕过频道治理审批。',
    risks:
      item.risks && item.risks.length > 0
        ? item.risks
        : ['证据样本可能偏向近期高频反馈。', '实现成本需要工程负责人二次校准。', '核心指标需要在评审后绑定真实数据源。'],
    evidenceRefs,
  });
}

export function buildProjectInitiationBrief(item: ProjectPriorityItem): ProjectInitiationBrief {
  const review = reviewProjectInitiationBrief(item);
  const sections: ProjectInitiationBriefSection[] = [
    {
      key: 'marketOpportunity',
      label: '市场机会',
      value: item.marketOpportunity?.trim() || '待补充市场窗口、业务机会、竞品或渠道变化。',
      aiPrompt: '识别外部机会、内部窗口和为什么现在要做。',
      evidenceRefs: item.evidenceRefs.filter((ref) => ref.includes('market') || ref.includes('channel')),
    },
    {
      key: 'userResearch',
      label: '用户调研',
      value: item.userResearch?.trim() || '待补充目标用户、访谈洞察、客户反馈或一线观察。',
      aiPrompt: '归纳用户痛点、目标用户画像和可验证需求。',
      evidenceRefs: item.evidenceRefs.filter((ref) => ref.includes('user') || ref.includes('feedback') || ref.includes('support')),
    },
    {
      key: 'currentDataAnalysis',
      label: '当前数据分析',
      value: item.currentDataAnalysis?.trim() || '待补充当前规模、转化、效率、风险或成本基线。',
      aiPrompt: '把现状数据转成可评审的量化基线。',
      evidenceRefs: item.evidenceRefs.filter((ref) => ref.includes('analytics') || ref.includes('data')),
    },
    {
      key: 'problem',
      label: '业务问题',
      value: item.problem.trim() || '待补充业务问题。',
      aiPrompt: '检查问题是否包含对象、现状、影响和紧迫性。',
      evidenceRefs: item.evidenceRefs,
    },
    {
      key: 'businessGoal',
      label: '业务目标与成功指标',
      value: `${item.goal.trim() || '待补充目标。'}\n${item.expectedOutcome.trim() || '待补充预期业务结果。'}`,
      aiPrompt: '把目标改成可度量、可验收、可追踪。',
      evidenceRefs: item.evidenceRefs,
    },
    {
      key: 'scope',
      label: '范围与非目标',
      value: `${item.scope?.trim() || '待补充范围。'}\n非目标：${item.nonGoals?.trim() || '待补充非目标。'}`,
      aiPrompt: '明确做什么、不做什么、依赖谁。',
      evidenceRefs: item.evidenceRefs,
    },
    {
      key: 'assumptions',
      label: '核心假设',
      value: joinListForBrief(item.assumptions, '待补充核心假设。'),
      aiPrompt: '识别最需要验证的业务、用户、技术和成本假设。',
      evidenceRefs: item.evidenceRefs,
    },
    {
      key: 'risks',
      label: '风险与依赖',
      value: joinListForBrief(item.risks, '待补充风险、依赖和缓解策略。'),
      aiPrompt: '提示成本估算、数据质量、依赖团队和策略风险。',
      evidenceRefs: item.evidenceRefs,
    },
    {
      key: 'acceptance',
      label: '完成标准',
      value: item.completionCriteria.trim() || '待补充完成标准。',
      aiPrompt: '检查是否可被管理者、运营和交付团队验收。',
      evidenceRefs: item.evidenceRefs,
    },
  ];
  const markdown = [`# ${item.title} 业务需求文档`, ...sections.map((section) => `## ${section.label}\n${section.value}`)].join(
    '\n\n',
  );

  return {
    projectId: item.id,
    title: item.title,
    status: item.status,
    readinessScore: review.readinessScore,
    sections,
    markdown,
  };
}

export function rankProjectPriorityItems(
  items: ProjectPriorityItem[],
  modelId?: ProjectPriorityModelId,
  weights?: ProjectPriorityWeights,
): RankedProjectPriorityItem[] {
  return items
    .map((item) => ({
      item,
      score: calculateProjectPriorityScore(item, modelId, weights),
      review: reviewProjectPriorityItem(item, modelId),
    }))
    .sort((first, second) => {
      const scoreDelta = second.score.score - first.score.score;

      if (Math.abs(scoreDelta) > 0.0001) {
        return scoreDelta;
      }

      const confidenceDelta = second.score.confidence - first.score.confidence;

      if (Math.abs(confidenceDelta) > 0.0001) {
        return confidenceDelta;
      }

      return first.item.title.localeCompare(second.item.title);
    })
    .map((entry, index) => ({
      ...entry,
      rank: index + 1,
    }));
}

// ④⑤⑧「Focus」排序（对标 Linear 的「what to work on first」）：把已排好名次的条目按「现在最该动手」
// 重排——评审就绪(ready) 的浮到最前，其次 needs_review，最后 blocked；同一就绪度内保持权威名次顺序。
// 关键：只重排「呈现顺序」，每个条目的 rank（优先级管理是排序的唯一真相，F9）原样保留、不被改写。
const focusReadinessOrder: Record<ProjectPriorityReviewStatus, number> = {
  ready: 0,
  needs_review: 1,
  blocked: 2,
};

export function orderProjectPriorityEntriesForFocus(
  entries: RankedProjectPriorityItem[],
): RankedProjectPriorityItem[] {
  return [...entries].sort((first, second) => {
    const readinessDelta = focusReadinessOrder[first.review.status] - focusReadinessOrder[second.review.status];

    if (readinessDelta !== 0) {
      return readinessDelta;
    }

    return first.rank - second.rank;
  });
}

export function deriveProjectPriorityMatrixPoints(
  items: ProjectPriorityItem[],
  modelId?: ProjectPriorityModelId,
  weights?: ProjectPriorityWeights,
): ProjectPriorityMatrixPoint[] {
  const rankedItems = rankProjectPriorityItems(items, modelId, weights);
  const maxValue = Math.max(...rankedItems.map((entry) => entry.score.valueAxis), 1);
  const maxEffort = Math.max(...rankedItems.map((entry) => entry.score.effortAxis), 1);

  return rankedItems.map((entry) => {
    const xPercent = clamp((entry.score.effortAxis / maxEffort) * 88 + 6, 6, 94);
    const yPercent = clamp((entry.score.valueAxis / maxValue) * 88 + 6, 6, 94);
    const isHighValue = yPercent >= 50;
    const isHighEffort = xPercent >= 50;

    return {
      id: entry.item.id,
      label: entry.item.title,
      modelId: modelId ?? entry.item.modelId,
      score: entry.score.score,
      xPercent,
      yPercent,
      quadrant: isHighValue && !isHighEffort
        ? 'quick_win'
        : isHighValue && isHighEffort
          ? 'strategic_bet'
          : !isHighValue && !isHighEffort
            ? 'low_yield'
            : 'reframe',
      reviewStatus: entry.review.status,
    };
  });
}

export function updateProjectPriorityItem(
  item: ProjectPriorityItem,
  patch: Partial<Omit<ProjectPriorityItem, 'inputs'>> & {
    inputs?: Partial<Record<ProjectPriorityFieldKey, number | undefined>>;
  },
): ProjectPriorityItem {
  return {
    ...item,
    ...patch,
    inputs: {
      ...item.inputs,
      ...patch.inputs,
    },
  };
}

const describeMissingProjectFields = (item: ProjectPriorityItem) => {
  const missingFields: string[] = [];

  if (!hasMeaningfulText(item.marketOpportunity, 30)) {
    missingFields.push('市场机会');
  }

  if (!hasMeaningfulText(item.userResearch, 30)) {
    missingFields.push('用户调研');
  }

  if (!hasMeaningfulText(item.currentDataAnalysis, 30) || !measurablePattern.test(item.currentDataAnalysis ?? '')) {
    missingFields.push('当前数据分析');
  }

  if (item.problem.trim().length < 20) {
    missingFields.push('问题定义');
  }

  if (item.goal.trim().length < 24 || !measurablePattern.test(item.goal)) {
    missingFields.push('目标指标');
  }

  if (item.assumptions.filter((assumption) => assumption.trim().length > 0).length === 0) {
    missingFields.push('核心假设');
  }

  if (item.completionCriteria.trim().length < 20 || !measurablePattern.test(item.completionCriteria)) {
    missingFields.push('完成标准');
  }

  if (item.evidenceRefs.length === 0) {
    missingFields.push('证据引用');
  }

  return missingFields;
};

const summarizeExpectedMetric = (item: ProjectPriorityItem) => {
  const completionCriteria = item.completionCriteria.trim();

  return completionCriteria || item.goal.trim() || '等待负责人补齐可验收指标';
};

const clampScore = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));

const labelScoreLevel = (score: number) => {
  if (score >= 80) {
    return '高';
  }

  if (score >= 65) {
    return '中高';
  }

  if (score >= 45) {
    return '中';
  }

  return '低';
};

const labelBenefitLevel = (score: number) => {
  if (score >= 80) {
    return '高收益';
  }

  if (score >= 65) {
    return '中高收益';
  }

  if (score >= 45) {
    return '中收益';
  }

  return '低收益';
};

const labelConfidence = (confidence: number) => {
  const normalizedConfidence = normalizeConfidence(confidence);

  if (normalizedConfidence >= 0.8) {
    return '高置信';
  }

  if (normalizedConfidence >= 0.6) {
    return '中置信';
  }

  return '低置信';
};

const deriveProjectTypeLabels = (item: ProjectPriorityItem): ProjectPriorityProjectTypeLabel[] => {
  if (item.projectTypes && item.projectTypes.length > 0) {
    return item.projectTypes;
  }

  if (item.title.includes('DCN')) {
    return ['基建'];
  }

  if (item.title.includes('动效')) {
    return ['UE', '规模'];
  }

  if (item.title.includes('C2C')) {
    return ['规模', '合规'];
  }

  return ['规模'];
};

const deriveBenefitTimeframeLabel = (projectTypes: ProjectPriorityProjectTypeLabel[]) => {
  if (projectTypes.includes('合规')) {
    return '合规窗口';
  }

  if (projectTypes.includes('基建')) {
    return '2-3Q';
  }

  if (projectTypes.includes('UE')) {
    return '1-2Q';
  }

  return '本季度';
};

const labelEvidenceStrength = (label: string) => {
  if (label === '强') {
    return 3;
  }

  if (label === '中') {
    return 2;
  }

  if (label === '弱') {
    return 1;
  }

  return 0;
};

const buildEvidenceSupport = (item: ProjectPriorityItem): ProjectInitiationPrecheck['evidenceSupport'] => {
  const hasDataEvidence =
    hasMeaningfulText(item.currentDataAnalysis, 30) ||
    item.evidenceRefs.some((ref) => /analytics|data|event|risk|inventory|store|finance/.test(ref));
  const dataAnalysisLabel = hasMeaningfulText(item.currentDataAnalysis, 30)
    ? '强'
    : hasDataEvidence
      ? '中'
      : '弱';
  const marketResearchLabel = hasMeaningfulText(item.marketResearch ?? item.marketOpportunity, 30) ? '中' : '缺';
  const competitorResearchLabel = hasMeaningfulText(item.competitorResearch, 24) ? '中' : '缺';
  const userInterviewLabel = hasMeaningfulText(item.userInterviewSummary ?? item.userResearch, 30) ? '中' : '弱';
  const totalStrength =
    labelEvidenceStrength(dataAnalysisLabel) +
    labelEvidenceStrength(marketResearchLabel) +
    labelEvidenceStrength(competitorResearchLabel) +
    labelEvidenceStrength(userInterviewLabel);
  const levelLabel = totalStrength >= 9 ? '强' : totalStrength >= 6 ? '中' : totalStrength >= 3 ? '不足' : '缺失';

  return {
    levelLabel,
    dataAnalysisLabel,
    marketResearchLabel,
    competitorResearchLabel,
    userInterviewLabel,
    summary:
      levelLabel === '不足' || levelLabel === '缺失'
        ? '已有部分讨论或数据线索，但市场调研、竞对调研、用户访谈还不足以直接支撑评审。'
        : '已有较完整的数据、调研和用户证据，可支撑进入评审池。',
  };
};

const buildDefaultProcessGoals = (
  item: ProjectPriorityItem,
  projectTypes: ProjectPriorityProjectTypeLabel[],
): ProjectInitiationProcessGoal[] => {
  if (projectTypes.includes('UE')) {
    return [
      {
        stage: '第1阶段',
        objective: '完成目标用户访谈、竞对体验对照和当前漏斗基线确认。',
        label: '补证据',
      },
      {
        stage: '第2阶段',
        objective: '完成低保真方案、AB 实验指标设计和风险依赖确认。',
        label: '方案验证',
      },
      {
        stage: '第3阶段',
        objective: '小流量上线，观察询价转化、页面停留和异常反馈。',
        label: '试点',
      },
    ];
  }

  if (projectTypes.includes('基建')) {
    return [
      {
        stage: '第1阶段',
        objective: '确认核心链路、事件口径、系统依赖和数据责任人。',
        label: '口径确认',
      },
      {
        stage: '第2阶段',
        objective: '完成最小链路打通和关键对象的可追溯验证。',
        label: '能力验证',
      },
      {
        stage: '第3阶段',
        objective: '接入首批业务项目并回收复用效率和稳定性指标。',
        label: '复用',
      },
    ];
  }

  return [
    {
      stage: '第1阶段',
      objective: `补齐 ${item.targetUsers || '目标用户'} 的现状数据、调研证据和目标收益测算。`,
      label: '补证据',
    },
    {
      stage: '第2阶段',
      objective: '完成试点范围、成本边界、资源依赖和验收口径确认。',
      label: '方案验证',
    },
    {
      stage: '第3阶段',
      objective: '小范围执行并回收核心指标，决定扩量、修正或终止。',
      label: '试点',
    },
  ];
};

const buildDefaultMilestones = (
  projectTypes: ProjectPriorityProjectTypeLabel[],
): ProjectInitiationMilestone[] => {
  if (projectTypes.includes('基建')) {
    return [
      { timeframe: 'W1', title: '依赖和口径确认', outcome: '确认系统边界、事件口径和数据责任人。', owner: '平台' },
      { timeframe: 'W2-W3', title: '最小链路打通', outcome: '完成首批核心对象和链路验证。', owner: '工程' },
      { timeframe: 'W4-W5', title: '业务接入试点', outcome: '接入首个业务项目并回收复用指标。', owner: '产研' },
    ];
  }

  return [
    { timeframe: 'W1', title: '证据补齐评审', outcome: '完成访谈、竞对、漏斗基线，确认战略/业绩支撑分。', owner: '产品' },
    { timeframe: 'W2', title: '方案和实验设计', outcome: '完成方案、实验口径、依赖清单和风险处理方案。', owner: '体验设计' },
    { timeframe: 'W3-W4', title: '试点上线', outcome: '小流量发布并跟踪转化、效率和异常反馈。', owner: '产研' },
    { timeframe: 'W5', title: '复盘与扩量决策', outcome: 'AI 对比目标收益与实际数据，建议扩量、修正或终止。', owner: '评审会' },
  ];
};

const buildProjectInitiationPrecheck = (
  item: ProjectPriorityItem,
  score: ProjectPriorityScore,
): ProjectInitiationPrecheck => {
  const projectTypeLabels = deriveProjectTypeLabels(item);
  const expectedBenefit = clampScore(readInput(item, 'expectedBenefit', score.valueAxis));
  const strategicAlignment = clampScore(readInput(item, 'strategicAlignment', expectedBenefit));
  const performanceScore = clampScore((expectedBenefit + readInput(item, 'businessValue', expectedBenefit)) / 2);
  const confidenceLabel = labelConfidence(readInput(item, 'confidence', score.confidence));
  const evidenceSupport = buildEvidenceSupport(item);
  const strategicLevel = labelScoreLevel((strategicAlignment + performanceScore) / 2);
  const riskFlags = new Set<string>(item.risks ?? []);

  if (evidenceSupport.levelLabel === '不足' || evidenceSupport.levelLabel === '缺失') {
    riskFlags.add('假设弱');
  }

  if (evidenceSupport.userInterviewLabel === '弱' || evidenceSupport.userInterviewLabel === '缺') {
    riskFlags.add('用户调研不足');
  }

  if (projectTypeLabels.includes('合规')) {
    riskFlags.add('合规待确认');
  }

  if (score.effortAxis >= 5 || readInput(item, 'implementationCost') >= 55) {
    riskFlags.add(projectTypeLabels.includes('基建') ? '依赖阻塞' : '成本不清');
  }

  if (strategicAlignment < 60) {
    riskFlags.add('战略支撑中');
  }

  const benefitLevel = labelBenefitLevel(expectedBenefit);
  const recommendedGate =
    riskFlags.size > 0
      ? `先处理 ${Array.from(riskFlags).slice(0, 2).join('、')}，再进入评审池`
      : '材料可进入评审池';

  return {
    projectTypeLabels,
    decisionSummary: `AI 判断：${item.title} 的${projectTypeLabels[0]}机会成立，${evidenceSupport.summary}${
      riskFlags.size > 0 ? `当前需关注 ${Array.from(riskFlags).slice(0, 2).join('、')}。` : '可以进入下一步评审。'
    }`,
    riskFlags: Array.from(riskFlags),
    recommendedGate,
    benefit: {
      levelLabel: benefitLevel,
      score: expectedBenefit,
      confidenceLabel,
      timeframeLabel: deriveBenefitTimeframeLabel(projectTypeLabels),
      expression: `${benefitLevel} · ${confidenceLabel} · ${deriveBenefitTimeframeLabel(projectTypeLabels)}`,
    },
    strategicSupport: {
      levelLabel: strategicLevel,
      strategyScore: strategicAlignment,
      performanceScore,
      summary: `战略支撑 ${strategicLevel}：关联「${item.strategicTarget || item.goal}」，仍需把目标收益和业务指标链路讲清楚。`,
    },
    evidenceSupport,
    processGoals: item.processGoals ?? buildDefaultProcessGoals(item, projectTypeLabels),
    milestones: item.milestones ?? buildDefaultMilestones(projectTypeLabels),
  };
};

export function buildProjectManagementScenarioModel(
  items: ProjectPriorityItem[],
  modelId: ProjectPriorityModelId,
): ProjectManagementScenarioModel {
  const rankedItems = rankProjectPriorityItems(items, modelId);
  const readyForReview = rankedItems.filter((entry) => entry.review.status === 'ready').length;
  const approved = rankedItems.filter((entry) => entry.item.status === 'approved').length;
  const blockedOrNeedsRevision = rankedItems.filter(
    (entry) => entry.review.status !== 'ready' || entry.item.status === 'draft',
  ).length;
  const averageEffort =
    rankedItems.reduce((total, entry) => total + entry.score.effortAxis, 0) / Math.max(rankedItems.length, 1);
  const resourcePressureLabel = averageEffort >= 5 ? '资源压力高' : averageEffort >= 3 ? '资源压力中' : '投入可控';
  const topEntry = rankedItems[0];
  const blockedEntry = rankedItems.find((entry) => entry.review.status !== 'ready');
  const draftEntry = rankedItems.find((entry) => entry.item.status === 'draft') ?? blockedEntry;
  const handoffCandidate = rankedItems.find((entry) => entry.item.status === 'approved') ?? topEntry;
  const decisionCandidate = rankedItems.find((entry) => entry.review.status === 'ready') ?? topEntry;

  const aiInsights: ProjectManagementAiInsight[] = [
    {
      id: 'project-ai-portfolio-focus',
      stage: 'portfolio',
      tone: blockedOrNeedsRevision > 0 ? 'warning' : 'success',
      title: blockedOrNeedsRevision > 0 ? '先处理材料质量，再开评审会' : '组合可进入评审',
      detail:
        blockedOrNeedsRevision > 0
          ? `${blockedOrNeedsRevision} 个项目仍是草稿或需要修订，建议先由 AI 协助补齐目标、假设和验收标准。`
          : `当前 ${readyForReview} 个项目材料足够进入优先级评审，可直接准备管理者决策摘要。`,
      evidenceRefs: draftEntry?.item.evidenceRefs ?? [],
    },
    {
      id: 'project-ai-intake-dedupe',
      stage: 'intake',
      tone: draftEntry ? 'warning' : 'info',
      title: draftEntry ? `${draftEntry.item.title} 需要补齐立项材料` : '立项池暂无阻塞草案',
      detail: draftEntry
        ? `AI 建议先补齐 ${describeMissingProjectFields(draftEntry.item).join('、') || '负责人确认'}，再提交排序。`
        : '可以从频道讨论、Opportunity 或 List 行继续生成候选项目。',
      evidenceRefs: draftEntry?.item.evidenceRefs ?? [],
    },
    {
      id: 'project-ai-decision-brief',
      stage: 'decision',
      tone: decisionCandidate?.review.status === 'ready' ? 'success' : 'warning',
      title: decisionCandidate ? `${decisionCandidate.item.title} 可生成决策摘要` : '等待可评审项目',
      detail: decisionCandidate
        ? `AI 会把评分、证据、核心假设和管理者追问压缩成会议前摘要，当前建议追问：${
            decisionCandidate.score.effortAxis >= 5 ? '资源来源与拆分验证' : '证据是否足以批准'
          }。`
        : '需要先完成立项材料、评分字段和 AI 评审。',
      evidenceRefs: decisionCandidate?.item.evidenceRefs ?? [],
    },
    {
      id: 'project-ai-handoff-readiness',
      stage: 'handoff',
      tone: handoffCandidate?.review.status === 'ready' ? 'success' : 'warning',
      title: handoffCandidate ? `${handoffCandidate.item.title} 可准备交接包` : '等待项目进入交接准备',
      detail: handoffCandidate
        ? `建议生成交接包草案，并保留 ${handoffCandidate.item.evidenceRefs.length} 条证据引用供审批追溯。`
        : '需要先完成优先级评审和决策记录。',
      evidenceRefs: handoffCandidate?.item.evidenceRefs ?? [],
    },
    {
      id: 'project-ai-learning-loop',
      stage: 'learning',
      tone: 'info',
      title: '复盘学习会校准下一轮模型',
      detail: topEntry
        ? `AI 将跟踪 ${topEntry.item.title} 的预期指标，回写假设验证结果并建议是否调整评分模板。`
        : '项目完成后会生成知识提案、记忆观察和评分模型校准建议。',
      evidenceRefs: topEntry?.item.evidenceRefs ?? [],
    },
  ];

  const intakeQueue = rankedItems
    .map((entry) => ({
      entry,
      initiationReview: reviewProjectInitiationBrief(entry.item),
    }))
    .filter(
      ({ entry, initiationReview }) =>
        entry.item.status !== 'approved' && (entry.item.status === 'draft' || initiationReview.status !== 'ready'),
    )
    .map<ProjectManagementIntakeQueueItem>(({ entry, initiationReview }) => {
      const missingFields = describeMissingProjectFields(entry.item);

      return {
        id: entry.item.id,
        title: entry.item.title,
        owner: entry.item.owner,
        reviewStatus: initiationReview.status,
        recommendedAction:
          missingFields.length > 0
            ? `补齐 ${missingFields.slice(0, 3).join('、')} 后重新提交`
            : initiationReview.nextAction,
        missingFields,
        precheck: buildProjectInitiationPrecheck(entry.item, entry.score),
      };
    });

  const decisionQueue = rankedItems
    .filter((entry) => entry.review.status === 'ready' && entry.item.status !== 'deferred')
    .slice(0, 4)
    .map<ProjectManagementDecisionQueueItem>((entry) => ({
      id: entry.item.id,
      title: entry.item.title,
      rank: entry.rank,
      score: entry.score.score,
      decisionBrief: `${entry.item.title} 当前排名 #${entry.rank}，目标是 ${entry.item.goal}`,
      reviewerQuestion:
        entry.score.effortAxis >= 5
          ? '投入较高，是否需要先拆出验证实验或明确资源来源？'
          : '是否认可当前证据足以进入批准或暂缓决策？',
    }));

  const handoffReadiness = (rankedItems.filter((entry) => entry.item.status === 'approved').length > 0
    ? rankedItems.filter((entry) => entry.item.status === 'approved')
    : rankedItems.slice(0, 3)
  ).map<ProjectManagementHandoffReadinessItem>((entry) => {
    const blockers = [
      ...describeMissingProjectFields(entry.item),
      ...(entry.review.status === 'ready' ? [] : ['AI评审未就绪']),
    ];

    return {
      id: entry.item.id,
      title: entry.item.title,
      packageStatus:
        entry.item.status === 'approved' ? 'approved_draft' : blockers.length > 0 ? 'needs_revision' : 'ready_to_prepare',
      blockers,
      nextAction:
        blockers.length > 0
          ? `先修复 ${blockers.slice(0, 2).join('、')}`
          : '生成交接包草案并进入审批确认。',
    };
  });

  const outcomeLearning = (rankedItems.filter((entry) => entry.item.status === 'approved').length > 0
    ? rankedItems.filter((entry) => entry.item.status === 'approved')
    : rankedItems.slice(0, 2)
  ).map<ProjectManagementOutcomeLearningItem>((entry) => ({
    id: entry.item.id,
    title: entry.item.title,
    expectedMetric: summarizeExpectedMetric(entry.item),
    currentProjection:
      entry.item.status === 'approved'
        ? '等待 DeliveryHub 或外部系统回写首个进展。'
        : '尚未批准，AI 先记录预期指标和假设基线。',
    aiRetrospectiveDraft: `复盘时对比「${entry.item.expectedOutcome}」与实际指标，判断核心假设是否成立。`,
  }));

  return {
    summary: {
      total: items.length,
      readyForReview,
      blockedOrNeedsRevision,
      approved,
      resourcePressureLabel,
    },
    aiInsights,
    intakeQueue,
    decisionQueue,
    handoffReadiness,
    outcomeLearning,
  };
}

export function createDemoProjectPriorityItems(channelId: string): ProjectPriorityItem[] {
  return [
    {
      id: 'project-priority-owned-car-purchase',
      channelId,
      title: '自营收车',
      owner: '自营业务负责人',
      status: 'approved',
      modelId: 'rice',
      projectTypes: ['规模'],
      strategicTarget: '提升自营收车有效线索响应和高价值车源履约效率。',
      problem: '自营门店收车线索分散在门店系统、销售反馈和估价记录中，导致高价值车源响应慢且履约成本不稳定。',
      goal: '在 Q3 将自营收车有效线索响应时长降低 30%，并覆盖 920 个季度车源机会。',
      targetUsers: '自营业务、门店销售、估价运营',
      expectedOutcome: '门店可以按车源价值和履约确定性处理线索，减少人工筛选和重复沟通。',
      assumptions: ['估价记录和门店跟进状态能稳定反映车源质量。', '门店愿意按照 SignalHub 生成的优先级清单处理线索。'],
      implementationStrategy: '先聚合估价、门店跟进和成交回溯数据，生成高价值车源清单，再通过 Lists 进入负责人确认。',
      completionCriteria: 'Q3 结束前，响应时长降低 30%，高价值车源处理覆盖率达到 85%，履约异常率降低 10%。',
      evidenceRefs: ['channel:channel-project-management', 'store:owned-car-leads', 'pricing:valuation-history'],
      inputs: {
        reach: 920,
        impact: 3,
        confidence: 0.82,
        effort: 3,
        businessValue: 95,
        timeCriticality: 88,
        riskReduction: 70,
        jobSize: 4,
        expectedBenefit: 92,
        implementationCost: 36,
        strategicAlignment: 86,
      },
    },
    {
      id: 'project-priority-category-motion',
      channelId,
      title: '品类动效',
      owner: '体验设计负责人',
      status: 'draft',
      modelId: 'rice',
      projectTypes: ['UE', '规模'],
      strategicTarget: '支撑季度目标：提升核心品类页到询价链路效率。',
      problem: '品类页和关键商品卡片缺少一致动效反馈，用户在浏览、筛选和切换时难以形成稳定预期。',
      goal: '在 6 周内让核心品类页点击转化率提升 8%，并覆盖 460 个关键品类流量入口。',
      targetUsers: 'C 端用户、体验设计、前端工程',
      expectedOutcome: '核心品类页形成可复用动效规范，减少体验割裂和重复设计。',
      assumptions: ['动效可以改善品类切换的感知速度。', '前端组件库能够承载统一动效 token。'],
      implementationStrategy: '先选取 3 个高流量品类试点，统一卡片、筛选和切换动效，再回收指标后扩展组件库。',
      completionCriteria: '6 周内完成 3 个品类试点，点击转化率提升 8%，动效组件复用率达到 70%。',
      evidenceRefs: ['analytics:category-clickstream', 'design:motion-audit'],
      inputs: {
        reach: 460,
        impact: 2,
        confidence: 0.75,
        effort: 2,
        businessValue: 62,
        timeCriticality: 45,
        riskReduction: 28,
        jobSize: 3,
        expectedBenefit: 82,
        implementationCost: 24,
        strategicAlignment: 78,
      },
    },
    {
      id: 'project-priority-dcn',
      channelId,
      title: 'DCN',
      owner: '平台工程负责人',
      status: 'draft',
      modelId: 'rice',
      projectTypes: ['基建'],
      strategicTarget: '建立跨系统复盘和项目优先级评审所需的数据协同能力。',
      problem: '数据协同网络缺少统一事件口径，跨系统项目复盘时难以定位真实影响范围和回滚路径。',
      goal: '在 Q3 建立 300 个核心事件映射，关键项目复盘取数时间降低 40%。',
      targetUsers: '数据平台、业务分析、项目负责人',
      expectedOutcome: '管理者可以在项目优先级评审中看到统一口径的数据影响和风险证据。',
      assumptions: ['核心事件口径可以在业务、数据和工程之间达成共识。', '现有数据链路具备补齐元数据的入口。'],
      implementationStrategy: '先覆盖自营、门店和加盟商三条链路的核心事件，再把映射关系沉淀到 OntoCore 合同。',
      completionCriteria: 'Q3 结束前完成 300 个事件映射，复盘取数时间降低 40%，核心链路口径争议低于 5%。',
      evidenceRefs: ['data:event-lineage', 'ontocore:event-contract-draft'],
      inputs: {
        reach: 300,
        impact: 3,
        confidence: 0.68,
        effort: 5,
        businessValue: 78,
        timeCriticality: 70,
        riskReduction: 86,
        jobSize: 6,
        expectedBenefit: 75,
        implementationCost: 58,
        strategicAlignment: 90,
      },
    },
    {
      id: 'project-priority-store-sales',
      channelId,
      title: '门店销售',
      owner: '门店运营负责人',
      status: 'draft',
      modelId: 'rice',
      projectTypes: ['规模'],
      strategicTarget: '提升门店高意向客户跟进完成率和销售转化窗口捕捉能力。',
      marketOpportunity:
        '市场机会来自 Q3 门店客流恢复和高意向客户到店转化窗口缩短：区域周报显示同城竞对已开始用库存推荐和顾问提醒抢占线索，若继续依赖人工跟进，预计会损失一批高价值试驾和置换机会。',
      marketResearch:
        '市场调研覆盖华东、华南 6 个城市门店，竞品门店普遍强化到店后 24 小时跟进和库存推荐，用户对“快速得到匹配车源和下一步报价”的期望明显提升。',
      competitorResearch:
        '竞对调研发现两家头部平台已经把客户意向评分、库存匹配和顾问待办绑定在门店工作台中，销售主管可按高意向客户清单组织每日复盘。',
      userInterviewSummary:
        '用户访谈覆盖 12 名门店销售、4 名区域经理和 18 位高意向客户；销售反馈最大痛点是客户意向、库存和跟进动作分散，客户反馈希望顾问能在当天给出更明确的车源与价格建议。',
      userResearch:
        '门店访谈和客户回访显示，高意向客户最容易在到店后 48 小时内流失；销售顾问需要一个按意向、预算、库存匹配和上次沟通结果排序的行动清单，区域经理需要看到未跟进原因和风险客户。',
      currentDataAnalysis:
        '当前数据基线：近 30 天 760 条高意向销售机会中，跟进完成率为 61%，平均首次响应 18 小时，库存推荐命中率 42%，其中 27% 的流失客户在回访中提到“等待反馈过久”。',
      problem: '门店销售过程中的客户意向、库存推荐和跟进动作割裂，导致高意向客户转化窗口被错过。',
      goal: '在 Q3 将门店高意向客户跟进完成率提升 18%，并覆盖 760 个季度销售机会。',
      targetUsers: '门店销售、区域经理、销售运营',
      expectedOutcome: '门店销售能够按客户意向和库存匹配结果获得下一步行动建议。',
      scope:
        '本期范围聚焦 5 家试点门店：聚合客户意向、库存匹配、上次沟通和未跟进原因，生成销售待办清单、区域经理复盘视图和日报提醒；不包含 CRM 重构、绩效政策调整和跨区域全面推广。',
      assumptions: ['销售跟进记录足够反映客户意向。', '区域经理愿意使用统一指标检查门店执行。'],
      implementationStrategy: '先在 5 家门店建立客户意向清单和库存推荐联动，再将高意向客户同步到日报评审。',
      completionCriteria: 'Q3 结束前高意向客户跟进完成率提升 18%，试点门店成交转化率提升 6%。',
      processGoals: [
        {
          stage: '第1阶段',
          objective: '完成 5 家试点门店销售访谈、客户流失原因复盘和当前漏斗基线确认。',
          label: '证据确认',
        },
        {
          stage: '第2阶段',
          objective: '上线高意向客户清单、库存匹配建议和区域经理日报复盘机制。',
          label: '试点验证',
        },
        {
          stage: '第3阶段',
          objective: '对比跟进完成率、首次响应时长和成交转化，决定扩展到更多门店。',
          label: '扩量决策',
        },
      ],
      milestones: [
        {
          timeframe: 'W1',
          title: 'BRD 和数据口径评审',
          outcome: '确认高意向定义、跟进完成口径、库存匹配逻辑和试点门店名单。',
          owner: '门店运营负责人',
        },
        {
          timeframe: 'W2-W3',
          title: '试点工作台和日报上线',
          outcome: '完成销售待办、区域经理复盘和风险客户提醒的最小闭环。',
          owner: '产品经理',
        },
        {
          timeframe: 'W4-W6',
          title: '效果观察和扩量决策',
          outcome: '回收跟进完成率、响应时长、成交转化和销售反馈，形成扩量建议。',
          owner: '项目管理委员会',
        },
      ],
      evidenceRefs: [
        'store:sales-follow-up',
        'inventory:recommendation-match',
        'analytics:store-sales-funnel-baseline',
        'research:store-sales-interviews',
        'competitor:store-sales-workbench-benchmark',
      ],
      inputs: {
        reach: 760,
        impact: 2,
        confidence: 0.78,
        effort: 4,
        businessValue: 82,
        timeCriticality: 74,
        riskReduction: 48,
        jobSize: 4,
        expectedBenefit: 80,
        implementationCost: 42,
        strategicAlignment: 72,
      },
    },
    {
      id: 'project-priority-franchise',
      channelId,
      title: '加盟商专项',
      owner: '加盟商运营负责人',
      status: 'submitted',
      modelId: 'rice',
      projectTypes: ['规模'],
      strategicTarget: '提升加盟商响应 SLA 和高风险问题关闭效率。',
      problem: '加盟商协作链路中的活动、库存、培训和问题反馈散落在多个渠道，管理者难以判断优先支持对象。',
      goal: '在 8 周内将加盟商问题响应 SLA 达标率提升 20%，覆盖 640 个季度协作对象。',
      targetUsers: '加盟商运营、区域经理、客服支持',
      expectedOutcome: '加盟商问题按影响范围、时效和风险自动聚合，形成优先处理清单。',
      assumptions: ['加盟商反馈和工单能映射到统一问题分类。', '区域经理愿意按优先级表组织周会。'],
      implementationStrategy: '先对接加盟商反馈、培训记录和客服工单，生成问题聚类，再把高优先级对象进入区域周会。',
      completionCriteria: '8 周内 SLA 达标率提升 20%，高风险加盟商问题关闭周期缩短 25%。',
      evidenceRefs: ['franchise:feedback', 'support:franchise-ticket'],
      inputs: {
        reach: 640,
        impact: 2.5,
        confidence: 0.76,
        effort: 4,
        businessValue: 86,
        timeCriticality: 78,
        riskReduction: 68,
        jobSize: 5,
        expectedBenefit: 84,
        implementationCost: 48,
        strategicAlignment: 78,
      },
    },
    {
      id: 'project-priority-dealer-mode',
      channelId,
      title: '经销模式专项',
      owner: '渠道策略负责人',
      status: 'draft',
      modelId: 'rice',
      projectTypes: ['规模'],
      strategicTarget: '提升经销试点策略复盘效率，降低试点毛利偏差。',
      problem: '经销模式试点中的价格、返利和线索分配规则缺少统一评估，导致策略讨论依赖人工经验。',
      goal: '在 Q3 完成 520 个经销线索样本评估，并将试点策略复盘周期缩短 30%。',
      targetUsers: '渠道策略、财务、区域销售',
      expectedOutcome: '经销模式试点能够按收益、风险和执行成本形成可比较的策略组合。',
      assumptions: ['线索分配和返利数据可以合并到统一评估样本。', '财务可以提供试点成本边界。'],
      implementationStrategy: '先抽取三个区域的经销线索样本，建立成本收益评估，再输出策略组合排序。',
      completionCriteria: 'Q3 结束前完成 520 个样本评估，策略复盘周期缩短 30%，试点毛利偏差低于 8%。',
      evidenceRefs: ['dealer:lead-samples', 'finance:rebate-policy'],
      inputs: {
        reach: 520,
        impact: 2.2,
        confidence: 0.7,
        effort: 4,
        businessValue: 76,
        timeCriticality: 66,
        riskReduction: 62,
        jobSize: 5,
        expectedBenefit: 78,
        implementationCost: 50,
        strategicAlignment: 74,
      },
    },
    {
      id: 'project-priority-c2c',
      channelId,
      title: 'C2C专项',
      owner: 'C2C业务负责人',
      status: 'draft',
      modelId: 'rice',
      projectTypes: ['规模', '合规'],
      strategicTarget: '提升 C2C 高意向撮合成功率，并提前识别交易履约风险。',
      problem: 'C2C 交易链路中卖家意愿、买家匹配和履约风险信号未形成闭环，影响撮合效率。',
      goal: '在 Q3 将 C2C 高意向撮合成功率提升 10%，覆盖 880 个季度交易机会。',
      targetUsers: 'C2C 运营、撮合顾问、风控支持',
      expectedOutcome: 'C2C 运营能够按交易机会价值和履约风险进行优先跟进。',
      assumptions: ['卖家意愿和买家匹配行为可以形成稳定评分。', '风控规则能在撮合前提供风险提示。'],
      implementationStrategy: '先整合买卖双方行为和风控标签，生成高意向撮合清单，再进入运营确认流程。',
      completionCriteria: 'Q3 结束前高意向撮合成功率提升 10%，高风险交易提前识别率达到 75%。',
      evidenceRefs: ['c2c:match-events', 'risk:transaction-flags'],
      inputs: {
        reach: 880,
        impact: 2.3,
        confidence: 0.72,
        effort: 5,
        businessValue: 84,
        timeCriticality: 80,
        riskReduction: 72,
        jobSize: 6,
        expectedBenefit: 88,
        implementationCost: 56,
        strategicAlignment: 82,
      },
    },
  ];
}
