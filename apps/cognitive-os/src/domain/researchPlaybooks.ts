import type {
  ActionItem,
  AgentRuntimeResearchArtifact,
  IdeaRecord,
  IdeaResearchDossier,
  IdeaResearchPlaybookSnapshot,
  Priority,
  ResearchArtifactQualityDimension,
  ResearchArtifactQualityScorecard,
  ResearchPlaybookTemplate,
  ResearchSkillAllowedTool,
  ResearchSkillCategory,
  ResearchSkillTemplate,
  RiskLevel,
} from './types';

const uniqueStrings = (values: string[]) => [...new Set(values.filter(Boolean))];
const clampScore = (value: number) => Math.max(0, Math.min(100, Math.floor(value)));

export type ResearchSourceRouteKind =
  | 'knowledge_platform'
  | 'external_scan'
  | 'ontology_context'
  | 'project_data'
  | 'human_review';

export interface ResearchSourceRoute {
  kind: ResearchSourceRouteKind;
  label: string;
  inputRef: string;
  query: string;
  permission: 'channel_scoped' | 'requires_admin_confirmation' | 'human_confirmed';
}

export interface ResearchPlaybookTask {
  id: string;
  playbookId: string;
  skillId: string;
  skillName: string;
  category: ResearchSkillCategory;
  title: string;
  summary: string;
  ownerRole: string;
  priority: Priority;
  riskLevel: RiskLevel;
  sourceRoutes: ResearchSourceRoute[];
  inputRefs: string[];
  outputRefs: string[];
  acceptanceCriteria: string[];
  requiresHumanApproval: boolean;
}

export interface ResearchPlaybookExecutionPlan {
  id: string;
  ideaId: string;
  dossierId: string;
  playbookId: string;
  title: string;
  status: 'planned';
  tasks: ResearchPlaybookTask[];
  sourceCoverage: Record<ResearchSourceRouteKind, number>;
  humanApprovalRequired: boolean;
}

const researchSkills: ResearchSkillTemplate[] = [
  {
    id: 'market-landscape-research',
    name: '市场格局研究',
    category: 'market_landscape',
    description: '把市场规模、竞争格局、客户细分和增长驱动拆成可审查的商业机会证据。',
    allowedTools: ['internal_knowledge', 'external_scan_digest', 'human_review'],
    riskLevel: 'L1',
    sourceSkillRefs: ['scientific-agent-skills:market-research-reports'],
    workflow: ['定义机会边界', '评估 TAM/SAM/SOM', '扫描竞争与替代方案', '形成机会窗口判断'],
    evaluationCriteria: ['TAM/SAM/SOM', 'Porter Five Forces', 'PESTLE', '竞争定位', '客户分层'],
    outputs: ['市场格局', '机会窗口', '竞争/替代风险'],
    safetyNotes: ['只使用已授权的内部知识和外部扫描摘要，关键结论需要人类确认。'],
  },
  {
    id: 'hypothesis-generation',
    name: '假设生成',
    category: 'hypothesis_generation',
    description: '把 Idea 背后的业务判断改写为可证伪假设、竞争性解释和验证实验。',
    allowedTools: ['internal_knowledge', 'human_review', 'ontology_context'],
    riskLevel: 'L1',
    sourceSkillRefs: ['scientific-agent-skills:hypothesis-generation'],
    workflow: ['识别核心现象', '生成竞争性解释', '标注可证伪条件', '设计验证实验'],
    evaluationCriteria: ['可证伪假设', '竞争性解释', '验证实验', '解释力', '最小实验成本'],
    outputs: ['可证伪假设', '实验预测', '关键反例'],
    safetyNotes: ['不得把 AI 推断当成事实；所有实验结论必须保留来源和假设状态。'],
  },
  {
    id: 'evidence-review',
    name: '证据综述',
    category: 'evidence_review',
    description: '按系统综述方式整理内部讨论、知识库条目、外部扫描和项目历史证据。',
    allowedTools: ['internal_knowledge', 'external_scan_digest', 'human_review', 'ontology_context'],
    riskLevel: 'L1',
    sourceSkillRefs: ['scientific-agent-skills:literature-review'],
    workflow: ['定义检索问题', '筛选证据来源', '按主题综合', '标注证据强度和缺口'],
    evaluationCriteria: ['纳入/排除标准', '证据强度', '冲突证据', '来源可追溯', '知识缺口'],
    outputs: ['证据矩阵', '冲突证据', '知识缺口'],
    safetyNotes: ['跨频道引用必须遵守频道权限；敏感证据默认只展示摘要。'],
  },
  {
    id: 'source-router',
    name: '数据源路由',
    category: 'source_router',
    description: '根据问题类型选择内部知识、本体、外部扫描、公开数据或项目数据的查询路径。',
    allowedTools: ['internal_knowledge', 'external_scan_digest', 'project_data', 'ontology_context', 'human_review'],
    riskLevel: 'L1',
    sourceSkillRefs: ['scientific-agent-skills:database-lookup'],
    workflow: ['识别查询意图', '选择数据源', '记录可访问边界', '返回原始来源引用'],
    evaluationCriteria: ['数据源适配', '权限边界', '原始来源', '查询可复现'],
    outputs: ['数据源清单', '查询计划', '来源引用'],
    safetyNotes: ['不直接调用未批准外部接口；先消费外部扫描服务吐回的摘要和证据包。'],
  },
  {
    id: 'counter-evidence-review',
    name: '反证审查',
    category: 'counter_evidence',
    description: '主动寻找失败模式、反例、替代解释和高风险阻塞条件。',
    allowedTools: ['internal_knowledge', 'external_scan_digest', 'human_review', 'ontology_context'],
    riskLevel: 'L2',
    sourceSkillRefs: ['scientific-agent-skills:hypothesis-generation', 'scientific-agent-skills:literature-review'],
    workflow: ['列出反事实场景', '寻找反例证据', '标注阻塞条件', '提出降险实验'],
    evaluationCriteria: ['反证', '失败模式', '替代解释', '风险可控性', '退出条件'],
    outputs: ['反证清单', '失败模式', '降险动作'],
    safetyNotes: ['涉及高风险行动时只给建议，不自动触发生产动作。'],
  },
  {
    id: 'feasibility-scorecard',
    name: '可行性评分卡',
    category: 'feasibility_scorecard',
    description: '把证据、ROI、能力依赖、实施成本和风险合成可进入立项判断的评分卡。',
    allowedTools: ['internal_knowledge', 'project_data', 'human_review', 'ontology_context'],
    riskLevel: 'L1',
    sourceSkillRefs: ['scientific-agent-skills:market-research-reports'],
    workflow: ['汇总价值证据', '估算 ROI', '检查能力依赖', '生成立项门槛和下一步'],
    evaluationCriteria: ['ROI', '准备度', '实施复杂度', '数据可采集性', '立项门槛'],
    outputs: ['可行性评分', '立项门槛', '实验/项目建议'],
    safetyNotes: ['评分只是决策输入，立项和资源承诺必须经过人类审批。'],
  },
];

const researchPlaybooks: ResearchPlaybookTemplate[] = [
  {
    id: 'business-feasibility-deep-dive',
    title: '商业可行性深评估',
    summary: '适合客户、收入、转化、ROI、成本或市场机会相关 Idea，输出可进入立项讨论的商业判断。',
    skillIds: [
      'market-landscape-research',
      'hypothesis-generation',
      'evidence-review',
      'source-router',
      'counter-evidence-review',
      'feasibility-scorecard',
    ],
    recommendedFor: ['商业机会', '客户转化', 'ROI 论证', '市场进入', '项目立项'],
    outputSections: ['市场格局', '可证伪假设', '证据综述', '反证与风险', '数据源计划', '立项门槛'],
    evaluationCriteria: ['TAM/SAM/SOM', '可证伪假设', '反证', 'ROI', '数据可采集性', '立项门槛'],
    safetyNotes: ['自动研究只能形成建议，频道管理员或 Idea Owner 确认后才能转入立项。'],
  },
  {
    id: 'lightweight-opportunity-review',
    title: '轻量机会初筛',
    summary: '适合早期 Idea 的快速证据整理和下一步判断，避免过早进入重调研。',
    skillIds: ['hypothesis-generation', 'evidence-review', 'feasibility-scorecard'],
    recommendedFor: ['早期机会', '候选 Idea', '证据不足'],
    outputSections: ['核心假设', '现有证据', '缺口', '下一步'],
    evaluationCriteria: ['可证伪假设', '证据强度', '关键缺口', '最小下一步'],
    safetyNotes: ['默认不触发外部扫描和生产系统动作。'],
  },
  {
    id: 'technical-feasibility-review',
    title: '技术可行性评估',
    summary: '适合平台、架构、数据、AI 能力相关 Idea，聚焦能力依赖和交付风险。',
    skillIds: ['hypothesis-generation', 'evidence-review', 'source-router', 'counter-evidence-review', 'feasibility-scorecard'],
    recommendedFor: ['技术能力', 'AI 能力', '平台建设', '数据工程'],
    outputSections: ['能力依赖', '技术假设', '证据与缺口', '实施风险', '交付门槛'],
    evaluationCriteria: ['能力依赖', '技术风险', '数据可获得性', '可验证实验', '交付门槛'],
    safetyNotes: ['技术实验不得默认访问生产数据，需遵守环境和权限隔离。'],
  },
  {
    id: 'counter-evidence-review',
    title: '反方审查',
    summary: '适合争议较大或高风险 Idea，先组织反证和失败模式，再决定是否继续投入。',
    skillIds: ['counter-evidence-review', 'evidence-review', 'hypothesis-generation'],
    recommendedFor: ['高风险', '争议', '反例明显', '投入较大'],
    outputSections: ['反证', '失败模式', '替代解释', '降险实验'],
    evaluationCriteria: ['反证', '退出条件', '最小降险动作', '人类确认'],
    safetyNotes: ['输出仅作为审查意见，不自动否决或批准 Idea。'],
  },
];

const commercialSignals = ['ROI', '预算', '客户', '销售', '转化', '收入', '市场', '成本', '审批', '商业', '加盟'];
const technicalSignals = ['技术', '架构', '模型', '数据', '平台', '算法', 'Agent', 'AI'];

export function listResearchSkills(): ResearchSkillTemplate[] {
  return researchSkills.map((skill) => ({
    ...skill,
    allowedTools: [...skill.allowedTools],
    sourceSkillRefs: [...skill.sourceSkillRefs],
    workflow: [...skill.workflow],
    evaluationCriteria: [...skill.evaluationCriteria],
    outputs: [...skill.outputs],
    safetyNotes: [...skill.safetyNotes],
  }));
}

export function listResearchPlaybooks(): ResearchPlaybookTemplate[] {
  return researchPlaybooks.map((playbook) => ({
    ...playbook,
    skillIds: [...playbook.skillIds],
    recommendedFor: [...playbook.recommendedFor],
    outputSections: [...playbook.outputSections],
    evaluationCriteria: [...playbook.evaluationCriteria],
    safetyNotes: [...playbook.safetyNotes],
  }));
}

export function recommendResearchPlaybookForIdea(idea: IdeaRecord): ResearchPlaybookTemplate {
  const playbooks = listResearchPlaybooks();
  const searchableText = [
    idea.title,
    idea.summary,
    idea.productType,
    ...idea.successMetrics,
    ...idea.risks,
    ...idea.evidence.map((evidence) => evidence.label),
  ].join(' ');

  if (commercialSignals.some((signal) => searchableText.includes(signal))) {
    return playbooks.find((playbook) => playbook.id === 'business-feasibility-deep-dive') ?? playbooks[0];
  }

  if (technicalSignals.some((signal) => searchableText.includes(signal))) {
    return playbooks.find((playbook) => playbook.id === 'technical-feasibility-review') ?? playbooks[0];
  }

  if (idea.risks.length > 1 || idea.assumptions.some((assumption) => assumption.status === 'contradicted')) {
    return playbooks.find((playbook) => playbook.id === 'counter-evidence-review') ?? playbooks[0];
  }

  return playbooks.find((playbook) => playbook.id === 'lightweight-opportunity-review') ?? playbooks[0];
}

export function buildIdeaResearchPlaybookSnapshot(
  idea: IdeaRecord,
  dossier?: Pick<IdeaResearchDossier, 'id'>,
): IdeaResearchPlaybookSnapshot {
  const playbook = recommendResearchPlaybookForIdea(idea);
  const skillsById = new Map(listResearchSkills().map((skill) => [skill.id, skill]));
  const selectedSkills = playbook.skillIds
    .map((skillId) => skillsById.get(skillId))
    .filter((skill): skill is ResearchSkillTemplate => Boolean(skill));

  const skillSnapshots = selectedSkills.map((skill) => ({
    id: skill.id,
    name: skill.name,
    category: skill.category,
    description: skill.description,
    allowedTools: [...skill.allowedTools],
    riskLevel: skill.riskLevel,
    sourceSkillRefs: [...skill.sourceSkillRefs],
    outputRefs: skill.outputs.map((output) => `research-output:${playbook.id}:${skill.id}:${output}`),
    evaluationCriteria: [...skill.evaluationCriteria],
  }));
  const sourceRefs = uniqueStrings([
    `idea:${idea.id}`,
    dossier ? `idea-research-dossier:${dossier.id}` : undefined,
    ...selectedSkills.flatMap((skill) => skill.sourceSkillRefs),
    ...idea.knowledgeLinks.map((knowledgeLink) => `knowledge:${knowledgeLink}`),
  ].filter((value): value is string => Boolean(value)));

  return {
    id: playbook.id,
    title: playbook.title,
    summary: playbook.summary,
    skillIds: [...playbook.skillIds],
    skillSnapshots,
    outputSections: [...playbook.outputSections],
    evaluationCriteria: uniqueStrings([
      ...playbook.evaluationCriteria,
      ...selectedSkills.flatMap((skill) => skill.evaluationCriteria),
    ]),
    sourceRefs,
    safetyNotes: uniqueStrings([
      ...playbook.safetyNotes,
      ...selectedSkills.flatMap((skill) => skill.safetyNotes),
    ]),
  };
}

const sourceRouteLabelByTool: Record<ResearchSkillAllowedTool, string> = {
  external_scan_digest: '外部扫描摘要',
  human_review: '人工确认',
  internal_knowledge: '知识平台',
  ontology_context: '领域本体',
  project_data: '项目/业务数据',
};

const sourceRouteKindByTool: Record<ResearchSkillAllowedTool, ResearchSourceRouteKind> = {
  external_scan_digest: 'external_scan',
  human_review: 'human_review',
  internal_knowledge: 'knowledge_platform',
  ontology_context: 'ontology_context',
  project_data: 'project_data',
};

const sourceRoutePermissionByTool: Record<ResearchSkillAllowedTool, ResearchSourceRoute['permission']> = {
  external_scan_digest: 'requires_admin_confirmation',
  human_review: 'human_confirmed',
  internal_knowledge: 'channel_scoped',
  ontology_context: 'channel_scoped',
  project_data: 'requires_admin_confirmation',
};

const ownerRoleByCategory: Record<ResearchSkillCategory, string> = {
  counter_evidence: 'AI 反方审查员',
  evidence_review: 'AI 研究员',
  feasibility_scorecard: 'AI 项目转译员',
  hypothesis_generation: 'AI 研究员',
  market_landscape: 'AI 研究员',
  source_router: 'AI 本体联络员',
};

const priorityByCategory: Record<ResearchSkillCategory, Priority> = {
  counter_evidence: 'P1',
  evidence_review: 'P1',
  feasibility_scorecard: 'P1',
  hypothesis_generation: 'P1',
  market_landscape: 'P1',
  source_router: 'P2',
};

const routeInputRef = ({
  dossier,
  idea,
  tool,
}: {
  dossier: IdeaResearchDossier;
  idea: IdeaRecord;
  tool: ResearchSkillAllowedTool;
}) => {
  if (tool === 'external_scan_digest') return `external-scan-digest:${idea.sourceChannelId}`;
  if (tool === 'human_review') return `human-review:${idea.ownerName ?? 'idea-owner'}`;
  if (tool === 'ontology_context') return `ontology-context:${idea.sourceChannelId}`;
  if (tool === 'project_data') return `project-data:${dossier.targetProjectPackageId}`;

  return idea.knowledgeLinks[0] ? `knowledge:${idea.knowledgeLinks[0]}` : `knowledge-query:${idea.id}`;
};

const buildSourceRoutes = ({
  dossier,
  idea,
  skill,
}: {
  dossier: IdeaResearchDossier;
  idea: IdeaRecord;
  skill: IdeaResearchPlaybookSnapshot['skillSnapshots'][number];
}): ResearchSourceRoute[] =>
  skill.allowedTools.map((tool) => ({
    kind: sourceRouteKindByTool[tool],
    label: sourceRouteLabelByTool[tool],
    inputRef: routeInputRef({ dossier, idea, tool }),
    query: `围绕“${idea.title}”执行${skill.name}，输出${skill.outputRefs.length}类结果。`,
    permission: sourceRoutePermissionByTool[tool],
  }));

const emptySourceCoverage = (): Record<ResearchSourceRouteKind, number> => ({
  external_scan: 0,
  human_review: 0,
  knowledge_platform: 0,
  ontology_context: 0,
  project_data: 0,
});

export function buildResearchPlaybookExecutionPlan({
  dossier,
  idea,
}: {
  dossier: IdeaResearchDossier;
  idea: IdeaRecord;
}): ResearchPlaybookExecutionPlan {
  const playbook = dossier.researchPlaybook ?? buildIdeaResearchPlaybookSnapshot(idea, dossier);
  const baseInputRefs = [
    `idea:${idea.id}`,
    `idea-research-dossier:${dossier.id}`,
    `research-playbook:${playbook.id}`,
  ];
  const tasks = playbook.skillSnapshots.map((skill) => {
    const sourceRoutes = buildSourceRoutes({ dossier, idea, skill });
    const inputRefs = uniqueStrings([
      ...baseInputRefs,
      `research-skill:${skill.id}`,
      ...sourceRoutes.map((route) => route.inputRef),
      ...skill.sourceSkillRefs,
      ...idea.evidence.map((evidence) => `evidence:${evidence.id}`),
    ]);

    return {
      id: `research-task-${dossier.id}-${skill.id}`,
      playbookId: playbook.id,
      skillId: skill.id,
      skillName: skill.name,
      category: skill.category,
      title: `${skill.name}：${idea.title}`,
      summary: skill.description,
      ownerRole: ownerRoleByCategory[skill.category],
      priority: priorityByCategory[skill.category],
      riskLevel: skill.riskLevel,
      sourceRoutes,
      inputRefs,
      outputRefs: [...skill.outputRefs],
      acceptanceCriteria: uniqueStrings([...skill.evaluationCriteria.slice(0, 4), ...playbook.outputSections.slice(0, 2)]),
      requiresHumanApproval: skill.riskLevel === 'L2' || skill.riskLevel === 'L3' || skill.riskLevel === 'L4',
    };
  });
  const sourceCoverage = tasks.reduce((coverage, task) => {
    task.sourceRoutes.forEach((route) => {
      coverage[route.kind] += 1;
    });

    return coverage;
  }, emptySourceCoverage());

  return {
    id: `research-plan-${dossier.id}-${playbook.id}`,
    ideaId: idea.id,
    dossierId: dossier.id,
    playbookId: playbook.id,
    title: `${playbook.title}执行计划`,
    status: 'planned',
    tasks,
    sourceCoverage,
    humanApprovalRequired: tasks.some((task) => task.requiresHumanApproval),
  };
}

export function buildResearchPlaybookTaskAction({
  idea,
  task,
}: {
  idea: Pick<IdeaRecord, 'id' | 'sourceChannelId' | 'title'>;
  task: ResearchPlaybookTask;
}): ActionItem {
  return {
    id: `action-${task.id}`,
    origin: {
      channelId: idea.sourceChannelId,
      dossierId: task.inputRefs.find((ref) => ref.startsWith('idea-research-dossier:'))?.replace('idea-research-dossier:', ''),
      ideaId: idea.id,
      label: `Playbook 调研 · ${idea.title}`,
      playbookId: task.playbookId,
      researchTaskId: task.id,
      skillId: task.skillId,
      sourceRefs: task.inputRefs,
      type: 'ResearchPlaybookTask',
    },
    priority: task.priority,
    riskLevel: task.riskLevel,
    status: task.requiresHumanApproval ? 'NeedsHuman' : 'Suggested',
    title: `执行调研任务：${task.title}`,
  };
}

const dimensionStatus = (score: number): ResearchArtifactQualityDimension['status'] => {
  if (score >= 80) return 'pass';
  if (score >= 60) return 'attention';
  return 'blocker';
};

const sourceFamily = (ref: string) => {
  if (ref.startsWith('external-scan-digest:')) return 'external_scan';
  if (ref.startsWith('knowledge:') || ref.startsWith('knowledge-query:')) return 'knowledge';
  if (ref.startsWith('ontology-context:')) return 'ontology';
  if (ref.startsWith('project-data:')) return 'project_data';
  if (ref.startsWith('human-review:')) return 'human_review';
  if (ref.startsWith('idea:')) return 'idea';

  return ref.split(':')[0] || 'unknown';
};

const buildDimension = (
  key: ResearchArtifactQualityDimension['key'],
  label: string,
  score: number,
  rationale: string,
): ResearchArtifactQualityDimension => {
  const normalizedScore = clampScore(score);

  return {
    key,
    label,
    score: normalizedScore,
    status: dimensionStatus(normalizedScore),
    rationale,
  };
};

export function buildResearchArtifactQualityScorecard(
  artifact: AgentRuntimeResearchArtifact,
): ResearchArtifactQualityScorecard {
  const sourceFamilies = new Set(artifact.evidenceRefs.map(sourceFamily));
  const hasNonIdeaSource = artifact.evidenceRefs.some((ref) => sourceFamily(ref) !== 'idea');
  const sourceScore = artifact.evidenceRefs.length === 0
    ? 20
    : hasNonIdeaSource
      ? artifact.evidenceRefs.length >= 3 && sourceFamilies.size >= 3
        ? 95
        : 85
      : 55;

  const methodSignals = [
    Boolean(artifact.taskId),
    Boolean(artifact.playbookId),
    Boolean(artifact.skillId),
    artifact.findings.length > 0,
  ].filter(Boolean).length;
  const methodScore = 35 + methodSignals * 15;
  const counterScore = artifact.riskSignals.length > 0 ? (artifact.riskSignals.length > 1 ? 90 : 85) : 35;
  const actionScore = artifact.nextActions.length === 0
    ? 45
    : artifact.confidence >= 0.8
      ? 85
      : artifact.confidence >= 0.65
        ? 75
        : 60;
  const dimensions = [
    buildDimension(
      'source_coverage',
      '来源覆盖',
      sourceScore,
      artifact.evidenceRefs.length === 0
        ? '缺少证据引用，无法追溯结论来源。'
        : hasNonIdeaSource
          ? `覆盖 ${sourceFamilies.size} 类来源，可回到原始证据检查。`
          : '只有 Idea 自身引用，需要补充知识、外部扫描或人工证据。',
    ),
    buildDimension(
      'method_alignment',
      '方法对齐',
      methodScore,
      `保留 ${methodSignals}/4 个方法锚点：任务、Playbook、技能和发现。`,
    ),
    buildDimension(
      'counter_evidence',
      '反证覆盖',
      counterScore,
      artifact.riskSignals.length > 0
        ? `包含 ${artifact.riskSignals.length} 条风险或反证信号。`
        : '缺少风险、反证或替代解释。',
    ),
    buildDimension(
      'actionability',
      '可行动性',
      actionScore,
      artifact.nextActions.length > 0
        ? `置信度 ${Math.round(artifact.confidence * 100)}%，并给出 ${artifact.nextActions.length} 个下一步。`
        : '缺少下一步人工复核或实验动作。',
    ),
  ];
  const blockers = [
    ...(artifact.evidenceRefs.length === 0 ? ['缺少可追溯证据来源'] : []),
    ...(artifact.evidenceRefs.length > 0 && !hasNonIdeaSource ? ['缺少外部/知识/项目来源交叉验证'] : []),
    ...(artifact.riskSignals.length === 0 ? ['缺少反证/风险信号'] : []),
    ...(artifact.nextActions.length === 0 ? ['缺少下一步人工动作'] : []),
    ...(artifact.confidence < 0.6 ? ['置信度低于采纳阈值'] : []),
  ];
  const overall = clampScore(dimensions.reduce((sum, dimension) => sum + dimension.score, 0) / dimensions.length);
  const gate = blockers.some((blocker) => blocker.includes('证据来源') || blocker.includes('交叉验证'))
    ? 'needs_more_evidence'
    : artifact.riskSignals.length === 0
      ? 'requires_counter_evidence'
      : overall >= 75
        ? 'ready_for_human_review'
        : 'needs_more_evidence';
  const gateLabelByGate: Record<ResearchArtifactQualityScorecard['gate'], string> = {
    needs_more_evidence: '需要补证',
    ready_for_human_review: '可人工复核',
    requires_counter_evidence: '需要反证审查',
  };

  return {
    artifactId: artifact.id,
    overall,
    gate,
    gateLabel: gateLabelByGate[gate],
    dimensions,
    blockers,
    reviewNotes: blockers.length > 0
      ? blockers.map((blocker) => `处理阻塞：${blocker}`)
      : ['证据、方法、反证和下一步动作满足人工复核入口。'],
  };
}
