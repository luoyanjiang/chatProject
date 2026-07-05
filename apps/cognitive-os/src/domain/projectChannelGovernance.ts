import { buildChannelMessageSingleSelectPoll } from './channelMessages';
import type { ChannelCanvas, ChannelCanvasBlock, ChannelList, ChannelListItem, ChannelMessagePoll } from './types';

export type ProjectChannelStage =
  | 'discussion'
  | 'brd_drafting'
  | 'submitted_for_initiation'
  | 'under_committee_review'
  | 'revision_requested'
  | 'initiation_approved'
  | 'priority_review'
  | 'prioritized'
  | 'executing'
  | 'paused'
  | 'closed'
  | 'retrospective';

export type ProjectType =
  | 'scale_growth'
  | 'user_experience'
  | 'compliance'
  | 'infrastructure'
  | 'ai_automation'
  | 'operations'
  | 'data'
  | 'partner_customer';

export type TenantProjectExecutionMode = 'signalhub_basic' | 'external_managed' | 'hybrid';
export type ProjectPriorityGrade = 'S' | 'A' | 'B' | 'C';
export type ProjectRiskLevel = 'normal' | 'warning' | 'critical';
export type ProjectResourcePressure = 'low' | 'medium' | 'high';
export type ProjectRequirementStatus = 'open' | 'in_progress' | 'done' | 'archived';

export type ProjectBrdSectionKey =
  | 'marketOpportunity'
  | 'userProblem'
  | 'strategicSupport'
  | 'assumptionEvidence'
  | 'businessGoals'
  | 'processGoals'
  | 'scope'
  | 'solutionStrategy'
  | 'requirementOutline'
  | 'milestonePlan'
  | 'risksDependencies'
  | 'completionCriteria'
  | 'resourceCost';

export interface ProjectBrdSectionDefinition {
  key: ProjectBrdSectionKey;
  prompt: string;
  title: string;
}

export interface ProjectBrdSectionState extends ProjectBrdSectionDefinition {
  content: string;
  deletable: boolean;
  evidenceRefs: string[];
  quality: 'missing' | 'needs_evidence' | 'ambiguous' | 'risky' | 'strong';
  required: boolean;
}

export interface ProjectBusinessRequirementDocument {
  canvasId: string;
  createdAt: string;
  id: string;
  projectChannelId: string;
  projectTitle: string;
  sections: ProjectBrdSectionState[];
  sourceRefs: string[];
  status: 'draft' | 'submitted' | 'revision_requested' | 'approved';
  updatedAt: string;
  version: number;
}

export interface ProjectBrdReadinessFinding {
  guidance: string;
  sectionKey: ProjectBrdSectionKey;
  severity: 'warning' | 'error';
  title: string;
}

export interface ProjectBrdReadinessReview {
  findings: ProjectBrdReadinessFinding[];
  readyToSubmit: boolean;
  score: number;
  status: 'ready' | 'needs_revision' | 'blocked';
}

export interface BuildProjectBrdDocumentInput {
  channelId: string;
  createdAt: string;
  projectTitle: string;
  sectionContent?: Partial<Record<ProjectBrdSectionKey, string>>;
  sourceRefs?: string[];
}

export interface BuildProjectBrdDocumentFromCanvasInput {
  blocks: Array<Pick<ChannelCanvasBlock, 'body' | 'sourceRefs' | 'title'>>;
  canvas: Pick<ChannelCanvas, 'channelId' | 'createdAt' | 'id' | 'sourceRefs' | 'updatedAt'>;
  projectTitle: string;
}

export interface ProjectInitiationSnapshot {
  auditId: string;
  brdDocumentId: string;
  brdVersion: number;
  committeeReviewerIds: string[];
  evidenceRefs: string[];
  id: string;
  involvedDomainIds: string[];
  milestones: string[];
  ownerId: string;
  partnerIds: string[];
  projectChannelId: string;
  projectTitle: string;
  projectType: ProjectType;
  resourceEstimate: string;
  status: 'submitted' | 'under_review' | 'approved_for_priority' | 'revision_requested' | 'rejected';
  submittedAt: string;
  submittedBy: string;
}

export interface ProjectInitiationReviewDiscussionDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export interface ProjectInitiationReviewMessageCandidate {
  createdAt: string;
  id: string;
  sourceRefs?: readonly string[];
}

export interface CreateProjectInitiationSnapshotInput {
  brd: ProjectBusinessRequirementDocument;
  committeeReviewerIds: string[];
  involvedDomainIds: string[];
  milestones: string[];
  now: string;
  ownerId: string;
  partnerIds: string[];
  projectType: ProjectType;
  resourceEstimate: string;
  submittedBy: string;
}

export interface ProjectRequirementField {
  id: string;
  label: string;
  required: boolean;
  type: 'date' | 'select' | 'status' | 'text' | 'url' | 'user';
}

export interface ProjectRequirementLike {
  key: string;
  status: ProjectRequirementStatus;
}

export interface BuildProjectRequirementListFromBrdInput {
  actorId: string;
  brd: ProjectBusinessRequirementDocument;
  now: string;
  ownerId?: string;
}

export interface BuildProjectRequirementListFromBrdResult {
  items: ChannelListItem[];
  list: ChannelList;
}

export interface ProjectCompletionSummary {
  completed: number;
  percent: number;
  total: number;
}

export interface ProjectOverviewInput {
  executionMode: TenantProjectExecutionMode;
  grade: ProjectPriorityGrade;
  progressPercent: number;
  projectChannelId: string;
  resourcePressure: ProjectResourcePressure;
  riskLevel: ProjectRiskLevel;
  stage: ProjectChannelStage;
  title: string;
}

export interface ProjectOverview {
  projectCount: number;
  resourcePressure: Record<ProjectResourcePressure, number>;
  riskCount: number;
  sLevelProjects: ProjectOverviewInput[];
  statusDistribution: Record<ProjectChannelStage, number>;
}

export const fixedProjectBrdSections: ProjectBrdSectionDefinition[] = [
  {
    key: 'marketOpportunity',
    title: '市场机会',
    prompt: '识别外部机会窗口、业务变化、渠道变化、竞对动作或政策变化。',
  },
  {
    key: 'userProblem',
    title: '用户 / 客户问题',
    prompt: '描述目标用户、痛点、当前绕行方式和未满足需求。',
  },
  {
    key: 'strategicSupport',
    title: '战略或业绩支撑',
    prompt: '说明项目支撑的战略目标、经营指标、收入、成本、风险或客户体验影响。',
  },
  {
    key: 'assumptionEvidence',
    title: '核心假设证据',
    prompt: '汇总数据分析、用户调研、市场调研、竞对调研、政策变化和运营反馈。',
  },
  {
    key: 'businessGoals',
    title: '业务目标与成功指标',
    prompt: '定义结果目标、基线、目标值、衡量方式和护栏指标。',
  },
  {
    key: 'processGoals',
    title: '过程目标',
    prompt: '定义里程碑级过程指标和领先指标。',
  },
  {
    key: 'scope',
    title: '范围与非范围',
    prompt: '说明纳入范围、排除范围、依赖和约束。',
  },
  {
    key: 'solutionStrategy',
    title: '方案策略',
    prompt: '拆解主要策略、工作流、备选方案和取舍。',
  },
  {
    key: 'requirementOutline',
    title: '需求轮廓',
    prompt: '列出初始需求组及其与目标的关系。',
  },
  {
    key: 'milestonePlan',
    title: '里程碑计划',
    prompt: '列出里程碑、目标日期、决策门和资源假设。',
  },
  {
    key: 'risksDependencies',
    title: '风险与依赖',
    prompt: '识别业务、技术、合规和资源依赖风险及缓解责任人。',
  },
  {
    key: 'completionCriteria',
    title: '完成标准',
    prompt: '定义完成、验收、上线、度量和复盘的标准。',
  },
  {
    key: 'resourceCost',
    title: '资源与成本估算',
    prompt: '估算产品、设计、研发、测试、数据、运营、法务、预算和外部依赖。',
  },
];

/**
 * Robust matching of a Canvas block title against a fixed BRD section title.
 *
 * Extraction previously required a verbatim `block.title.trim() === section.title` match, so any
 * renamed/aliased/decorated block was silently dropped. `resolveBrdSectionKeyForBlockTitle`
 * normalizes both sides and adds a small explicit alias map so insight/idea-origin titles still
 * fold into the correct section.
 */

// Trailing annotation groups such as（必填）(选填) / (required) that decorate a section title.
const brdSectionTitleAnnotationPattern =
  /[（(【[「『]\s*(必填|选填|可选|非必填|required|optional)\s*[）)】\]」』]/gi;
// Leading / trailing bracket and punctuation decorations to strip from a candidate title.
const brdSectionTitleLeadingDecorationPattern = /^[\s【[（(「『《：:·|\-—~〜"'“”‘’`]+/;
const brdSectionTitleTrailingDecorationPattern = /[\s】\]）)」』》：:·|\-—~〜。.、,，;；!！?？"'“”‘’`]+$/;

const normalizeBrdSectionTitle = (value: string): string => {
  if (!value) {
    return '';
  }

  let text = value.replace(brdSectionTitleAnnotationPattern, ' ').trim();
  text = text.replace(brdSectionTitleLeadingDecorationPattern, '');
  text = text.replace(brdSectionTitleTrailingDecorationPattern, '');
  // Collapse internal whitespace runs to a single space so that decorated variants of titles that
  // legitimately contain a space (e.g. "用户 / 客户问题") still match.
  text = text.replace(/\s+/g, ' ').trim();

  return text;
};

// Explicit alias map: insight/idea-origin titles that legitimately fold into a fixed BRD section
// but do not share its exact wording. Keys are already-normalized alias titles. Each alias is
// justified by the target section's title and prompt in `fixedProjectBrdSections`, and the map is
// kept intentionally minimal.
const brdSectionTitleAliases: Record<string, ProjectBrdSectionKey> = {
  // marketOpportunity — prompt: "识别外部机会窗口、业务变化、渠道变化…"
  机会窗口: 'marketOpportunity',
  市场机会窗口: 'marketOpportunity',
  // userProblem — title "用户 / 客户问题"; prompt: "描述目标用户、痛点…"
  用户问题: 'userProblem',
  客户问题: 'userProblem',
  用户痛点: 'userProblem',
  '用户/客户问题': 'userProblem',
  // assumptionEvidence — title "核心假设证据"; prompt: "汇总数据分析、用户调研…"
  核心假设: 'assumptionEvidence',
  假设与证据: 'assumptionEvidence',
  // risksDependencies — title "风险与依赖"
  风险与依赖项: 'risksDependencies',
};

export function resolveBrdSectionKeyForBlockTitle(title: string): ProjectBrdSectionKey | null {
  const normalized = normalizeBrdSectionTitle(title ?? '');
  if (!normalized) {
    return null;
  }

  const directMatch = fixedProjectBrdSections.find(
    (section) => normalizeBrdSectionTitle(section.title) === normalized,
  );
  if (directMatch) {
    return directMatch.key;
  }

  return brdSectionTitleAliases[normalized] ?? null;
}

export const defaultProjectRequirementFields: ProjectRequirementField[] = [
  { id: 'key', label: 'Key', required: true, type: 'text' },
  { id: 'title', label: '标题', required: true, type: 'text' },
  { id: 'description', label: '描述', required: true, type: 'text' },
  { id: 'brdLink', label: '需求文档链接', required: false, type: 'url' },
  { id: 'productManager', label: '产品经理', required: false, type: 'user' },
  { id: 'developmentLead', label: '开发负责人', required: false, type: 'user' },
  { id: 'testLead', label: '测试负责人', required: false, type: 'user' },
  { id: 'startDate', label: '开始日期', required: false, type: 'date' },
  { id: 'completionDate', label: '完成日期', required: false, type: 'date' },
  { id: 'status', label: '状态', required: true, type: 'status' },
  { id: 'priority', label: '优先级', required: false, type: 'select' },
  { id: 'tags', label: '标签', required: false, type: 'text' },
];

const allProjectStages: ProjectChannelStage[] = [
  'discussion',
  'brd_drafting',
  'submitted_for_initiation',
  'under_committee_review',
  'revision_requested',
  'initiation_approved',
  'priority_review',
  'prioritized',
  'executing',
  'paused',
  'closed',
  'retrospective',
];

const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const uniqueStrings = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

export const getProjectRequirementListSourceRef = (projectChannelId: string) => `project-requirements:${projectChannelId}`;

const projectRequirementListFieldOrder = [
  'title',
  'key',
  'description',
  'brdLink',
  'productManager',
  'developmentLead',
  'testLead',
  'startDate',
  'completionDate',
  'status',
  'priority',
  'tags',
];

const getSectionContent = (
  section: ProjectBrdSectionDefinition,
  sectionContent: Partial<Record<ProjectBrdSectionKey, string>> = {},
) => sectionContent[section.key]?.trim() ?? '';

const hasMeasurableSignal = (value: string) => /(\d|%|percent|目标|基线|提升|降低|完成|上线|验收)/i.test(value);

const evidenceSignalPatterns: Array<{ pattern: RegExp; ref: string }> = [
  { pattern: /数据|指标|漏斗|转化|基线|看板|分析/i, ref: 'evidence:data-analysis' },
  { pattern: /用户访谈|客户访谈|门店访谈|问卷|调研/i, ref: 'evidence:user-research' },
  { pattern: /市场|行业|渠道|机会窗口/i, ref: 'evidence:market-research' },
  { pattern: /竞对|竞争|对标/i, ref: 'evidence:competitor-research' },
  { pattern: /政策|法规|合规/i, ref: 'evidence:policy-change' },
  { pattern: /运营|客服|销售|门店|反馈/i, ref: 'evidence:operations-feedback' },
];

const inferSectionEvidenceRefs = (sectionKey: ProjectBrdSectionKey, content: string) => {
  if (sectionKey !== 'assumptionEvidence' || !content.trim()) {
    return [];
  }

  return evidenceSignalPatterns.filter((signal) => signal.pattern.test(content)).map((signal) => signal.ref);
};

export function buildDefaultProjectBrdDocument({
  channelId,
  createdAt,
  projectTitle,
  sectionContent = {},
  sourceRefs = [],
}: BuildProjectBrdDocumentInput): ProjectBusinessRequirementDocument {
  const canvasId = `project-brd-${channelId}`;

  return {
    canvasId,
    createdAt,
    id: `brd-${channelId}`,
    projectChannelId: channelId,
    projectTitle,
    sections: fixedProjectBrdSections.map((section) => {
      const content = getSectionContent(section, sectionContent);
      const evidenceRefs = inferSectionEvidenceRefs(section.key, content);

      return {
        ...section,
        content,
        deletable: false,
        evidenceRefs,
        quality: !content
          ? 'missing'
          : section.key === 'assumptionEvidence' && evidenceRefs.length === 0
            ? 'needs_evidence'
            : 'strong',
        required: true,
      };
    }),
    sourceRefs: [`canvas:${canvasId}`, ...sourceRefs],
    status: 'draft',
    updatedAt: createdAt,
    version: 1,
  };
}

export function buildProjectBrdDocumentFromCanvas({
  blocks,
  canvas,
  projectTitle,
}: BuildProjectBrdDocumentFromCanvasInput): ProjectBusinessRequirementDocument {
  const sourceRefs = uniqueStrings([
    `canvas:${canvas.id}`,
    ...canvas.sourceRefs,
    ...blocks.flatMap((block) => block.sourceRefs),
  ]);
  const sectionContent = fixedProjectBrdSections.reduce<Partial<Record<ProjectBrdSectionKey, string>>>(
    (contentBySection, section) => {
      const matchingBlockBodies = blocks
        .filter((block) => resolveBrdSectionKeyForBlockTitle(block.title) === section.key)
        .map((block) => block.body.trim())
        .filter(Boolean);

      if (matchingBlockBodies.length > 0) {
        contentBySection[section.key] = matchingBlockBodies.join('\n\n');
      }

      return contentBySection;
    },
    {},
  );
  const brd = buildDefaultProjectBrdDocument({
    channelId: canvas.channelId,
    createdAt: canvas.createdAt,
    projectTitle,
    sectionContent,
    sourceRefs,
  });

  return {
    ...brd,
    canvasId: canvas.id,
    sourceRefs,
    updatedAt: canvas.updatedAt,
  };
}

export function reviewProjectBrdReadiness(brd: ProjectBusinessRequirementDocument): ProjectBrdReadinessReview {
  const findings: ProjectBrdReadinessFinding[] = [];

  for (const section of brd.sections) {
    if (!section.content.trim()) {
      findings.push({
        guidance: `${section.title} 是立项模板固定块，需要在申请立项前补齐。`,
        sectionKey: section.key,
        severity: 'error',
        title: `${section.title}缺失`,
      });
      continue;
    }

    if (section.key === 'assumptionEvidence' && section.evidenceRefs.length === 0) {
      findings.push({
        guidance: '核心假设需要至少引用数据分析、用户调研、市场/竞对调研、政策变化或运营反馈。',
        sectionKey: section.key,
        severity: 'error',
        title: '核心假设缺少证据引用',
      });
    }

    if (section.key === 'completionCriteria' && !hasMeasurableSignal(section.content)) {
      findings.push({
        guidance: '完成标准需要包含可验收或可度量的指标、上线条件或复盘标准。',
        sectionKey: section.key,
        severity: 'error',
        title: '完成标准不可度量',
      });
    }
  }

  const completedSections = brd.sections.filter((section) => section.content.trim()).length;
  const score = Math.round((completedSections / brd.sections.length) * 100);
  const errorCount = findings.filter((finding) => finding.severity === 'error').length;

  return {
    findings,
    readyToSubmit: findings.length === 0,
    score,
    status: errorCount > 0 ? 'blocked' : findings.length > 0 ? 'needs_revision' : 'ready',
  };
}

export function createProjectInitiationSnapshot({
  brd,
  committeeReviewerIds,
  involvedDomainIds,
  milestones,
  now,
  ownerId,
  partnerIds,
  projectType,
  resourceEstimate,
  submittedBy,
}: CreateProjectInitiationSnapshotInput): ProjectInitiationSnapshot {
  const compactNow = compactTimestamp(now);

  return {
    auditId: `audit-initiation-${brd.projectChannelId}-${compactNow}`,
    brdDocumentId: brd.id,
    brdVersion: brd.version,
    committeeReviewerIds: [...committeeReviewerIds],
    evidenceRefs: [...brd.sourceRefs],
    id: `initiation-${brd.projectChannelId}-${compactNow}`,
    involvedDomainIds: [...involvedDomainIds],
    milestones: [...milestones],
    ownerId,
    partnerIds: [...partnerIds],
    projectChannelId: brd.projectChannelId,
    projectTitle: brd.projectTitle,
    projectType,
    resourceEstimate,
    status: 'submitted',
    submittedAt: now,
    submittedBy,
  };
}

const getBrdSectionContent = (brd: ProjectBusinessRequirementDocument, sectionKey: ProjectBrdSectionKey) =>
  brd.sections.find((section) => section.key === sectionKey)?.content.trim() ?? '';

const parseRequirementOutlineItems = (content: string) => {
  const chunks = content
    .split(/\n|；|;/)
    .map((item) => item.replace(/^[-\d.\s、]+/, '').trim())
    .filter(Boolean);

  return chunks.map((chunk, index) => {
    const normalizedChunk = chunk.replace(/[。.]$/u, '').trim();
    const match = normalizedChunk.match(/^([A-Za-z][A-Za-z0-9-]*\d+)\s+(.+)$/);
    const fallbackKey = `REQ-${String(index + 1).padStart(3, '0')}`;
    const title = match?.[2]?.trim() || normalizedChunk;

    return {
      description: title,
      key: match?.[1] ?? fallbackKey,
      title,
    };
  });
};

export function buildProjectRequirementListFromBrd({
  actorId,
  brd,
  now,
  ownerId = actorId,
}: BuildProjectRequirementListFromBrdInput): BuildProjectRequirementListFromBrdResult {
  const compactNow = compactTimestamp(now);
  const requirementSourceRef = getProjectRequirementListSourceRef(brd.projectChannelId);
  const listId = `list-${brd.projectChannelId}-requirements-${compactNow}`;
  const sourceRefs = uniqueStrings([
    `channel:${brd.projectChannelId}`,
    `brd:${brd.id}`,
    `canvas:${brd.canvasId}`,
    requirementSourceRef,
    ...brd.sourceRefs,
  ]);
  const fieldsById = new Map(defaultProjectRequirementFields.map((field) => [field.id, field]));
  const fields: ChannelList['fields'] = projectRequirementListFieldOrder.flatMap((fieldId) => {
    const field = fieldsById.get(fieldId);
    if (!field) {
      return [];
    }

    return [
      {
        id: field.id,
        label: field.label,
        options:
          field.id === 'status'
            ? ['open', 'in_progress', 'done', 'blocked']
            : field.id === 'priority'
              ? ['P0', 'P1', 'P2', 'P3']
              : undefined,
        required: field.required,
        type: field.type,
      },
    ];
  });
  const list: ChannelList = {
    id: listId,
    channelId: brd.projectChannelId,
    createdAt: now,
    createdBy: actorId,
    directoryPath: ['频道文档', '需求管理'],
    fields,
    kind: 'custom',
    sourceRefs,
    status: 'active',
    title: `${brd.projectTitle} 需求 List`,
    updatedBy: actorId,
    updatedAt: now,
    views: [
      { id: `${listId}-view-all`, title: '全部需求', filter: 'all' },
      { id: `${listId}-view-open`, title: '未完成', filter: 'open' },
      { id: `${listId}-view-done`, title: '已完成', filter: 'done' },
    ],
  };
  const requirementOutlineItems = parseRequirementOutlineItems(getBrdSectionContent(brd, 'requirementOutline'));
  const items: ChannelListItem[] = requirementOutlineItems.map((item, index) => ({
    id: `list-item-${listId}-${index + 1}`,
    channelId: brd.projectChannelId,
    createdAt: now,
    createdBy: actorId,
    fieldValues: {
      key: item.key,
      title: item.title,
      description: item.description,
      brdLink: `canvas:${brd.canvasId}`,
      productManager: ownerId,
      developmentLead: null,
      testLead: null,
      startDate: null,
      completionDate: null,
      status: 'open',
      priority: 'P1',
      tags: brd.projectTitle,
    },
    linkedIdeaIds: [],
    linkedSignalIds: [],
    listId,
    order: index + 1,
    sourceRefs: uniqueStrings([...sourceRefs, `project-requirement:${item.key}`]),
    status: 'open',
    title: item.title,
    updatedAt: now,
  }));

  return {
    items,
    list,
  };
}

export function getProjectInitiationReviewSourceRefs(snapshot: ProjectInitiationSnapshot): string[] {
  return [`project-initiation:${snapshot.id}`, `project-initiation-channel:${snapshot.projectChannelId}`];
}

export function findProjectInitiationReviewMessage<Message extends ProjectInitiationReviewMessageCandidate>(
  messages: readonly Message[],
  snapshot: ProjectInitiationSnapshot,
): Message | undefined {
  const reviewSourceRefs = new Set(getProjectInitiationReviewSourceRefs(snapshot));
  const matchedMessages = messages
    .filter((message) => message.sourceRefs?.some((sourceRef) => reviewSourceRefs.has(sourceRef)))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

  return matchedMessages.find((message) => Boolean((message as { poll?: unknown }).poll)) ?? matchedMessages[0];
}

export function buildProjectInitiationReviewDiscussionDraft(
  snapshot: ProjectInitiationSnapshot,
): ProjectInitiationReviewDiscussionDraft {
  const sourceRefs = Array.from(
    new Set([
      ...getProjectInitiationReviewSourceRefs(snapshot),
      `channel:${snapshot.projectChannelId}`,
      ...snapshot.evidenceRefs,
    ]),
  );
  const reviewerLabel =
    snapshot.committeeReviewerIds.length > 0 ? snapshot.committeeReviewerIds.join('、') : '项目管理委员会';
  const partnerLabel = snapshot.partnerIds.length > 0 ? snapshot.partnerIds.join('、') : '待补充';
  const domainLabel = snapshot.involvedDomainIds.length > 0 ? snapshot.involvedDomainIds.join('、') : '待补充';
  const milestoneLabel = snapshot.milestones.length > 0 ? snapshot.milestones.join('、') : '待补充';

  return {
    body: [
      `立项评审：${snapshot.projectTitle}`,
      '',
      `评委请在本线程回复意见，并围绕价值、证据、范围、资源和风险提出追问。`,
      `投票选项：通过 / 有条件通过 / 退回修改 / 不通过。`,
      `工作流：立项评审。讨论达成结论后，由委员会负责人回到立项管理记录通过或退回。`,
      '',
      `Owner：${snapshot.ownerId}`,
      `项目合伙人：${partnerLabel}`,
      `涉及领域：${domainLabel}`,
      `资源估算：${snapshot.resourceEstimate || '待补充'}`,
      `里程碑：${milestoneLabel}`,
      `评委：${reviewerLabel}`,
      `BRD：${snapshot.brdDocumentId} v${snapshot.brdVersion}`,
    ].join('\n'),
    sourceLabel: `立项评审 · ${snapshot.projectTitle}`,
    sourceRefs,
  };
}

export function buildProjectInitiationReviewReplyDraft(snapshot: ProjectInitiationSnapshot): string {
  return [
    `评审意见：${snapshot.projectTitle}`,
    '',
    '投票：通过 / 有条件通过 / 退回修改 / 不通过',
    '价值判断：',
    '证据与假设：',
    '范围与资源：',
    '风险与前置条件：',
    '需要补充：',
  ].join('\n');
}

export function buildProjectInitiationReviewPoll(snapshot: ProjectInitiationSnapshot): ChannelMessagePoll {
  return buildChannelMessageSingleSelectPoll({
    id: `poll-project-initiation-${snapshot.projectChannelId}`,
    options: ['通过', '有条件通过', '退回修改', '不通过'],
    title: '立项评审投票',
  });
}

export function calculateRequirementCompletion(requirements: ProjectRequirementLike[]): ProjectCompletionSummary {
  const total = requirements.filter((requirement) => requirement.status !== 'archived').length;
  const completed = requirements.filter((requirement) => requirement.status === 'done').length;

  return {
    completed,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
    total,
  };
}

export function buildProjectOverview(projects: ProjectOverviewInput[]): ProjectOverview {
  const statusDistribution = Object.fromEntries(allProjectStages.map((stage) => [stage, 0])) as Record<ProjectChannelStage, number>;
  const resourcePressure: Record<ProjectResourcePressure, number> = {
    high: 0,
    low: 0,
    medium: 0,
  };

  for (const project of projects) {
    statusDistribution[project.stage] += 1;
    resourcePressure[project.resourcePressure] += 1;
  }

  return {
    projectCount: projects.length,
    resourcePressure,
    riskCount: projects.filter((project) => project.riskLevel !== 'normal').length,
    sLevelProjects: projects.filter((project) => project.grade === 'S'),
    statusDistribution,
  };
}

export function resolveTenantExecutionModeLabel(mode: TenantProjectExecutionMode): string {
  if (mode === 'external_managed') {
    return '外部项目系统';
  }

  if (mode === 'hybrid') {
    return '混合模式';
  }

  return 'SignalHub 基础项目管理';
}
