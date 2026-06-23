export type ProjectPriorityModelId = 'rice' | 'wsjf' | 'cost_benefit';
export type ProjectPriorityReviewStatus = 'ready' | 'needs_review' | 'blocked';
export type ProjectPriorityFindingSeverity = 'info' | 'warning' | 'error';
export type ProjectPriorityFieldKey =
  | 'reach'
  | 'impact'
  | 'confidence'
  | 'effort'
  | 'businessValue'
  | 'timeCriticality'
  | 'riskReduction'
  | 'jobSize'
  | 'expectedBenefit'
  | 'implementationCost'
  | 'strategicAlignment';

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
  problem: string;
  goal: string;
  targetUsers: string;
  expectedOutcome: string;
  assumptions: string[];
  implementationStrategy: string;
  completionCriteria: string;
  evidenceRefs: string[];
  inputs: Partial<Record<ProjectPriorityFieldKey, number>>;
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

export const getProjectPriorityModel = (modelId: ProjectPriorityModelId): ProjectPriorityModelDefinition =>
  projectPriorityModels.find((model) => model.id === modelId) ?? projectPriorityModels[0];

export function calculateProjectPriorityScore(
  item: ProjectPriorityItem,
  modelId: ProjectPriorityModelId = item.modelId,
): ProjectPriorityScore {
  const model = getProjectPriorityModel(modelId);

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

export function rankProjectPriorityItems(
  items: ProjectPriorityItem[],
  modelId?: ProjectPriorityModelId,
): RankedProjectPriorityItem[] {
  return items
    .map((item) => ({
      item,
      score: calculateProjectPriorityScore(item, modelId),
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

export function deriveProjectPriorityMatrixPoints(
  items: ProjectPriorityItem[],
  modelId?: ProjectPriorityModelId,
): ProjectPriorityMatrixPoint[] {
  const rankedItems = rankProjectPriorityItems(items, modelId);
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

export function createDemoProjectPriorityItems(channelId: string): ProjectPriorityItem[] {
  return [
    {
      id: 'project-priority-owned-car-purchase',
      channelId,
      title: '自营收车',
      owner: '自营业务负责人',
      status: 'submitted',
      modelId: 'rice',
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
        expectedBenefit: 58,
        implementationCost: 24,
        strategicAlignment: 50,
      },
    },
    {
      id: 'project-priority-dcn',
      channelId,
      title: 'DCN',
      owner: '平台工程负责人',
      status: 'draft',
      modelId: 'rice',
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
      status: 'submitted',
      modelId: 'rice',
      problem: '门店销售过程中的客户意向、库存推荐和跟进动作割裂，导致高意向客户转化窗口被错过。',
      goal: '在 Q3 将门店高意向客户跟进完成率提升 18%，并覆盖 760 个季度销售机会。',
      targetUsers: '门店销售、区域经理、销售运营',
      expectedOutcome: '门店销售能够按客户意向和库存匹配结果获得下一步行动建议。',
      assumptions: ['销售跟进记录足够反映客户意向。', '区域经理愿意使用统一指标检查门店执行。'],
      implementationStrategy: '先在 5 家门店建立客户意向清单和库存推荐联动，再将高意向客户同步到日报评审。',
      completionCriteria: 'Q3 结束前高意向客户跟进完成率提升 18%，试点门店成交转化率提升 6%。',
      evidenceRefs: ['store:sales-follow-up', 'inventory:recommendation-match'],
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
