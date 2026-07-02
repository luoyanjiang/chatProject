import type { ProjectManagementExternalMappingValidation } from './projectManagementExternalMapping';

export type ProjectManagementGovernanceCadenceStatus = 'attention' | 'blocked' | 'ready';

export type ProjectManagementGovernanceCadenceGroupKey =
  | 'automation_external'
  | 'execution_resource'
  | 'intake'
  | 'priority_publish'
  | 'retrospective_learning';

export interface ProjectManagementGovernanceCadenceCounts {
  actionPacketsRequiringApproval: number;
  automationConfirmations: number;
  averageRequirementProgress: number;
  brdGapCount: number;
  highRiskProjects: number;
  intakeEvidenceGaps: number;
  learningArchived: number;
  mappingMissingFields: number;
  pendingInitiationReviews: number;
  priorityCalibrationGaps: number;
  publishReceiptsAttention: number;
  readyForPriority: number;
  resourceConflicts: number;
  retrospectiveEffectBlocked: number;
  retrospectiveKnowledgePending: number;
  retrospectiveReady: number;
  sGradeProjects: number;
  trackingMissingOwners: number;
  trackingMissingPrd: number;
  trackingNeedsEffect: number;
  votingPending: number;
}

export interface ProjectManagementGovernanceCadenceItem {
  groupKey: ProjectManagementGovernanceCadenceGroupKey;
  id: string;
  label: string;
  metric: string;
  nextAction: string;
  ownerRole: string;
  sourceRefs: string[];
  status: ProjectManagementGovernanceCadenceStatus;
  summary: string;
  urgency: number;
}

export interface ProjectManagementGovernanceCadenceGroup {
  attention: number;
  blocked: number;
  items: ProjectManagementGovernanceCadenceItem[];
  key: ProjectManagementGovernanceCadenceGroupKey;
  label: string;
  ready: number;
}

export interface ProjectManagementGovernanceCadence {
  agenda: ProjectManagementGovernanceCadenceItem[];
  groups: ProjectManagementGovernanceCadenceGroup[];
  items: ProjectManagementGovernanceCadenceItem[];
  summary: {
    attention: number;
    blocked: number;
    generatedAt: string;
    nextMeetingFocus: string;
    readinessScore: number;
    ready: number;
    total: number;
  };
}

const groupLabels: Record<ProjectManagementGovernanceCadenceGroupKey, string> = {
  automation_external: '自动化与外接',
  execution_resource: '执行与资源',
  intake: '立项入口',
  priority_publish: '优先级发布',
  retrospective_learning: '复盘学习',
};

const groupOrder: ProjectManagementGovernanceCadenceGroupKey[] = [
  'intake',
  'priority_publish',
  'execution_resource',
  'automation_external',
  'retrospective_learning',
];

const statusWeight: Record<ProjectManagementGovernanceCadenceStatus, number> = {
  attention: 2,
  blocked: 3,
  ready: 1,
};

const sanitizeSourceRefs = (sourceRefs: string[]) =>
  Array.from(
    new Set(sourceRefs.filter((sourceRef) => !sourceRef.startsWith('secret://') && !sourceRef.startsWith('credential:'))),
  );

const statusFromCount = (count: number, statusWhenPositive: ProjectManagementGovernanceCadenceStatus) =>
  count > 0 ? statusWhenPositive : 'ready';

const buildItem = (
  item: Omit<ProjectManagementGovernanceCadenceItem, 'sourceRefs'>,
  sourceRefs: string[],
): ProjectManagementGovernanceCadenceItem => ({
  ...item,
  sourceRefs: sanitizeSourceRefs(sourceRefs),
});

export const buildProjectManagementGovernanceCadence = ({
  counts,
  mappingStatus,
  now,
  sourceRefs,
}: {
  counts: ProjectManagementGovernanceCadenceCounts;
  mappingStatus: ProjectManagementExternalMappingValidation['status'];
  now: string;
  sourceRefs: string[];
}): ProjectManagementGovernanceCadence => {
  const effectGapCount = counts.trackingNeedsEffect + counts.retrospectiveEffectBlocked;
  const executionOwnershipGapCount = counts.trackingMissingOwners + counts.trackingMissingPrd;
  const isMappingBlocked = mappingStatus === 'blocked' || counts.mappingMissingFields > 0;
  const requirementProgressStatus: ProjectManagementGovernanceCadenceStatus =
    counts.averageRequirementProgress < 50 ? 'blocked' : counts.averageRequirementProgress < 80 ? 'attention' : 'ready';

  const items: ProjectManagementGovernanceCadenceItem[] = [
    buildItem(
      {
        groupKey: 'intake',
        id: 'brd-evidence',
        label: 'BRD 证据补齐',
        metric: String(counts.brdGapCount),
        nextAction: '回到项目频道 Canvas 补齐目标、调研、假设和完成标准。',
        ownerRole: '项目 Owner',
        status: statusFromCount(counts.brdGapCount, 'attention'),
        summary: '立项材料缺口会直接影响委员会评审质量。',
        urgency: 62,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'intake',
        id: 'initiation-review',
        label: '评审讨论发起',
        metric: String(counts.pendingInitiationReviews),
        nextAction: '把可评审提案推进到讨论区，确认评委、Owner 和投票截止时间。',
        ownerRole: '评审召集人',
        status: statusFromCount(counts.pendingInitiationReviews, 'attention'),
        summary: '待评审提案需要形成明确评审房间和意见收敛节奏。',
        urgency: 68,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'intake',
        id: 'reviewer-votes',
        label: '评委投票收敛',
        metric: String(counts.votingPending),
        nextAction: '提醒未投票评委，必要时由委员会主持人组织同步讨论。',
        ownerRole: '委员会主持人',
        status: statusFromCount(counts.votingPending, 'attention'),
        summary: '投票未收敛会阻塞项目进入优先级排序池。',
        urgency: 70,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'intake',
        id: 'revision-loop',
        label: '退回复提闭环',
        metric: String(counts.intakeEvidenceGaps),
        nextAction: '把委员会意见同步回项目频道，要求 Owner 标明复提版本。',
        ownerRole: '项目 Owner',
        status: statusFromCount(counts.intakeEvidenceGaps, 'attention'),
        summary: '补证项目需要避免在立项池长期悬挂。',
        urgency: 58,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'priority_publish',
        id: 'priority-calibration',
        label: '模型参数校准',
        metric: String(counts.priorityCalibrationGaps),
        nextAction: '委员会确认 RICE/WSJF 等模型参数，再进入发布。',
        ownerRole: '项目管理委员会',
        status: statusFromCount(counts.priorityCalibrationGaps, 'attention'),
        summary: 'AI 建议值和委员会判断差异需要留下可审计解释。',
        urgency: 76,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'priority_publish',
        id: 'decision-queue',
        label: '排序决策队列',
        metric: String(counts.readyForPriority),
        nextAction: '把可排序项目压缩成会议可读的决策摘要。',
        ownerRole: 'PMO',
        status: statusFromCount(counts.readyForPriority, 'attention'),
        summary: '可排序项目需要明确本轮是否进入 S/A/B/C 级。',
        urgency: 72,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'priority_publish',
        id: 's-grade-protection',
        label: 'S级资源保障',
        metric: String(counts.sGradeProjects),
        nextAction: '确认 S 级项目是否已有资源、风险 Owner 和同步节奏。',
        ownerRole: '资源负责人',
        status: counts.sGradeProjects > 0 ? 'ready' : 'attention',
        summary: 'S 级项目是组织资源取舍的最高优先级。',
        urgency: counts.sGradeProjects > 0 ? 32 : 64,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'priority_publish',
        id: 'publish-receipts',
        label: '频道回执追踪',
        metric: String(counts.publishReceiptsAttention),
        nextAction: '对未确认资源承诺的频道发起回执追问。',
        ownerRole: 'PMO',
        status: statusFromCount(counts.publishReceiptsAttention, 'attention'),
        summary: '发布后的频道回执决定优先级是否真正进入执行。',
        urgency: 74,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'execution_resource',
        id: 'resource-conflicts',
        label: '资源冲突协调',
        metric: String(counts.resourceConflicts),
        nextAction: '在资源协调中确认冲突项目、受影响角色和替代排期。',
        ownerRole: '资源负责人',
        status: statusFromCount(counts.resourceConflicts, 'blocked'),
        summary: '跨项目资源冲突需要在委员会例会前明确取舍。',
        urgency: 94,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'execution_resource',
        id: 'high-risk',
        label: '高风险项目处理',
        metric: String(counts.highRiskProjects),
        nextAction: '打开项目风险详情，生成 PMO 协调或项目频道风险讨论。',
        ownerRole: 'PMO',
        status: statusFromCount(counts.highRiskProjects, 'blocked'),
        summary: '四星以上风险项目需要先处理进度、资源或范围问题。',
        urgency: 100,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'execution_resource',
        id: 'requirement-progress',
        label: '需求完成进度',
        metric: `${counts.averageRequirementProgress}%`,
        nextAction: '确认低进度项目是否存在范围膨胀、阻塞依赖或验收口径不清。',
        ownerRole: '项目 Owner',
        status: requirementProgressStatus,
        summary: '项目组合需要同时看完成比例和剩余风险。',
        urgency: requirementProgressStatus === 'blocked' ? 88 : 48,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'execution_resource',
        id: 'execution-ownership',
        label: 'Owner/PRD 缺口',
        metric: String(executionOwnershipGapCount),
        nextAction: '补齐需求负责人和 PRD 链接，避免执行项失去验收依据。',
        ownerRole: '项目 Owner',
        status: statusFromCount(executionOwnershipGapCount, counts.trackingMissingOwners > 0 ? 'blocked' : 'attention'),
        summary: '执行项缺责任人或文档会让项目跟进变成口头同步。',
        urgency: counts.trackingMissingOwners > 0 ? 86 : 66,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'automation_external',
        id: 'action-approval',
        label: '动作包审批',
        metric: String(counts.actionPacketsRequiringApproval),
        nextAction: '逐一确认动作包是否允许写入项目频道、知识回流或外部系统。',
        ownerRole: '项目管理员',
        status: statusFromCount(counts.actionPacketsRequiringApproval, 'attention'),
        summary: 'AI/Agent 生成的写入动作必须有人确认。',
        urgency: 82,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'automation_external',
        id: 'automation-confirmation',
        label: '自动化确认',
        metric: String(counts.automationConfirmations),
        nextAction: '先看自动化试运行结果，再决定是否启用规则。',
        ownerRole: '平台管理员',
        status: statusFromCount(counts.automationConfirmations, 'attention'),
        summary: '自动化只负责提效，不替委员会做最终判断。',
        urgency: 78,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'automation_external',
        id: 'external-mapping',
        label: '执行系统映射',
        metric: String(counts.mappingMissingFields),
        nextAction: '在设置中补齐字段映射，完成试运行后再允许外部写入。',
        ownerRole: '平台管理员',
        status: isMappingBlocked ? 'blocked' : 'ready',
        summary: 'Jira/飞书等外部系统映射不完整时，只能生成动作包，不能写入。',
        urgency: isMappingBlocked ? 90 : 36,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'automation_external',
        id: 'external-dry-run',
        label: '外部试运行',
        metric: isMappingBlocked ? '待修复' : '可试运行',
        nextAction: isMappingBlocked ? '先修复字段映射，再生成外部系统试运行摘要。' : '用脱敏来源执行一次外部交接试运行。',
        ownerRole: '平台管理员',
        status: isMappingBlocked ? 'blocked' : 'ready',
        summary: '外部写入前必须先确认映射和来源引用。',
        urgency: isMappingBlocked ? 84 : 34,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'retrospective_learning',
        id: 'effect-recovery',
        label: '效果回收',
        metric: String(effectGapCount),
        nextAction: '要求 Owner 上传分析链接或填写上线效果，并说明样本口径。',
        ownerRole: '项目 Owner',
        status: statusFromCount(effectGapCount, 'attention'),
        summary: '没有效果证据，复盘只能停留在过程描述。',
        urgency: 69,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'retrospective_learning',
        id: 'retrospective-doc',
        label: '复盘文档准备',
        metric: String(counts.retrospectiveReady),
        nextAction: '由项目管理 Agent 在项目频道生成复盘文档初稿。',
        ownerRole: '复盘人',
        status: statusFromCount(counts.retrospectiveReady, 'attention'),
        summary: '复盘材料应回到项目频道 Canvas，而不是堆在管理页。',
        urgency: 56,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'retrospective_learning',
        id: 'knowledge-return',
        label: '知识回流',
        metric: String(counts.retrospectiveKnowledgePending),
        nextAction: '确认经验边界、适用条件和后续项目可复用性。',
        ownerRole: '知识负责人',
        status: statusFromCount(counts.retrospectiveKnowledgePending, 'attention'),
        summary: '知识提案需要项目频道确认后再回流 OntoCore。',
        urgency: 54,
      },
      sourceRefs,
    ),
    buildItem(
      {
        groupKey: 'retrospective_learning',
        id: 'learning-archive',
        label: '经验归档',
        metric: String(counts.learningArchived),
        nextAction: counts.learningArchived > 0 ? '检查归档经验是否已进入下轮项目上下文。' : '把已验收复盘沉淀成经验卡片。',
        ownerRole: '知识负责人',
        status: counts.learningArchived > 0 ? 'ready' : 'attention',
        summary: '归档经验要能反向影响后续立项、优先级和风险识别。',
        urgency: counts.learningArchived > 0 ? 30 : 50,
      },
      sourceRefs,
    ),
  ];

  const groups = groupOrder.map((key) => {
    const groupItems = items.filter((item) => item.groupKey === key);

    return {
      attention: groupItems.filter((item) => item.status === 'attention').length,
      blocked: groupItems.filter((item) => item.status === 'blocked').length,
      items: groupItems,
      key,
      label: groupLabels[key],
      ready: groupItems.filter((item) => item.status === 'ready').length,
    };
  });
  const blocked = items.filter((item) => item.status === 'blocked').length;
  const attention = items.filter((item) => item.status === 'attention').length;
  const ready = items.filter((item) => item.status === 'ready').length;
  const readinessScore = Math.round((ready / Math.max(1, items.length)) * 100);
  const agenda = [...items]
    .sort((left, right) => statusWeight[right.status] - statusWeight[left.status] || right.urgency - left.urgency)
    .slice(0, 5);

  return {
    agenda,
    groups,
    items,
    summary: {
      attention,
      blocked,
      generatedAt: now,
      nextMeetingFocus:
        blocked > 0
          ? '优先处理阻塞项，再确认需人工审批的动作包。'
          : attention > 0
            ? '本轮聚焦待确认事项，避免进入下周阻塞。'
            : '本轮可进入发布、归档或低频巡检。',
      readinessScore,
      ready,
      total: items.length,
    },
  };
};
