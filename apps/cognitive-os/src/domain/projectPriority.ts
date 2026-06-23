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

export function calculateProjectPriorityScore(item: ProjectPriorityItem): ProjectPriorityScore {
  const model = getProjectPriorityModel(item.modelId);

  if (item.modelId === 'wsjf') {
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

  if (item.modelId === 'cost_benefit') {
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

export function reviewProjectPriorityItem(item: ProjectPriorityItem): ProjectPriorityReview {
  const score = calculateProjectPriorityScore(item);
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

export function rankProjectPriorityItems(items: ProjectPriorityItem[]): RankedProjectPriorityItem[] {
  return items
    .map((item) => ({
      item,
      score: calculateProjectPriorityScore(item),
      review: reviewProjectPriorityItem(item),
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

export function deriveProjectPriorityMatrixPoints(items: ProjectPriorityItem[]): ProjectPriorityMatrixPoint[] {
  const rankedItems = rankProjectPriorityItems(items);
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
      modelId: entry.item.modelId,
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
      id: 'project-priority-onboarding',
      channelId,
      title: 'Enterprise onboarding signal loop',
      owner: '增长产品负责人',
      status: 'submitted',
      modelId: 'rice',
      problem: '企业客户激活过程中，关键风险信号分散在频道、CRM 和支持记录里，账户团队难以及时形成下一步行动。',
      goal: '在 Q3 将企业客户首月激活率提升 12%，并让每日账户评审覆盖 620 个季度触达对象。',
      targetUsers: '企业客户成功、销售工程师、增长产品经理',
      expectedOutcome: '账户团队每天收到可追踪的 onboarding 信号摘要，并能把高风险账户转入行动清单。',
      assumptions: ['CRM 阶段变更和支持标签能稳定反映客户阻塞点。', '账户团队愿意在每日例会中处理 SignalHub 推荐行动。'],
      implementationStrategy: '先连接 CRM cohort 与支持标签，生成频道每日摘要，再把高风险账户写入 Lists 供负责人确认。',
      completionCriteria: 'Q3 结束前，首月激活率提升 12%，每日评审使用率达到 80%，高风险账户处理 SLA 小于 2 个工作日。',
      evidenceRefs: ['channel:channel-sales', 'crm:enterprise-onboarding-cohort', 'support-tag:onboarding-risk'],
      inputs: {
        reach: 620,
        impact: 3,
        confidence: 0.87,
        effort: 2,
      },
    },
    {
      id: 'project-priority-partner-api',
      channelId,
      title: 'Partner API billing bridge',
      owner: '平台集成负责人',
      status: 'draft',
      modelId: 'wsjf',
      problem: '合作伙伴账单数据进入财务系统存在人工同步，影响季度结算窗口和客户扩容沟通。',
      goal: '在下个季度结算窗口前，把合作伙伴账单同步延迟从 5 天降低到 1 天。',
      targetUsers: '合作伙伴运营、财务系统管理员、平台集成团队',
      expectedOutcome: '财务和运营团队可以在 SignalHub 看到同步状态和异常回执，并减少人工对账。',
      assumptions: ['合作伙伴 API 字段稳定。', '财务系统能接受中间状态回执。'],
      implementationStrategy: '先实现只读同步和异常回执，再通过审批将确认后的同步意图交给外部项目系统。',
      completionCriteria: '季度结算窗口前完成 3 个核心合作伙伴接入，同步延迟 P90 小于 1 天。',
      evidenceRefs: ['jira:PAY-100', 'channel:channel-sales'],
      inputs: {
        businessValue: 90,
        timeCriticality: 80,
        riskReduction: 52,
        jobSize: 3,
      },
    },
    {
      id: 'project-priority-docs-refresh',
      channelId,
      title: 'Internal docs quality refresh',
      owner: '知识运营负责人',
      status: 'draft',
      modelId: 'cost_benefit',
      problem: '内部项目交接文档质量不稳定，导致重复提问和立项包返工。',
      goal: '在 6 周内让核心立项模板的返工率降低 20%。',
      targetUsers: '产品经理、项目负责人、知识运营',
      expectedOutcome: '立项模板包含统一完成标准、证据引用和 AI 评审建议。',
      assumptions: ['现有频道文档足够抽取常见返工模式。'],
      implementationStrategy: '从高频返工模板开始，先改造文档块结构，再加入本地质量检查。',
      completionCriteria: '6 周内 5 个高频模板完成改造，立项包返工率降低 20%。',
      evidenceRefs: ['channel-canvas:idea-validation-doc'],
      inputs: {
        expectedBenefit: 60,
        implementationCost: 30,
        strategicAlignment: 35,
        confidence: 0.75,
      },
    },
  ];
}
