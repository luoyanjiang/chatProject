import {
  createProjectLifecycleEvent,
  reduceProjectLifecycleState,
  summarizeProjectLifecycleState,
  type ProjectLifecycleEvent,
  type ProjectLifecycleStage,
  type ProjectLifecycleSummary,
} from './projectLifecycleEvents';

export interface ProjectManagementLifecycleProjectFact {
  approvedAt?: string;
  archivedAt?: string;
  channelId: string;
  id: string;
  ownerId?: string;
  priorityPublishedAt?: string;
  priorityRank?: number;
  projectTitle: string;
  rejectedAt?: string;
  rejectionReason?: string;
  retrospective?: {
    hasEffectEvidence: boolean;
    hasKnowledgeProposal: boolean;
    isArchived: boolean;
  };
  reviewStartedAt?: string;
  sourceRefs: string[];
  submittedAt?: string;
  tracking?: {
    effectRecorded: boolean;
    progressPercent: number;
    requirementDone: number;
    requirementTotal: number;
    riskStars: number;
  };
}

export interface ProjectManagementLifecycleProjectionProject {
  attentionCount: number;
  channelId: string;
  currentStage: ProjectLifecycleStage;
  id: string;
  projectTitle: string;
  sourceRefs: string[];
  summary: ProjectLifecycleSummary;
  timeline: ProjectLifecycleEvent[];
}

export interface ProjectManagementLifecycleAttentionItem {
  nextAction: string;
  projectId: string;
  projectTitle: string;
  reason: string;
  reasonCode:
    | 'initiation_rejected'
    | 'retrospective_learning_pending'
    | 'tracking_effect_missing'
    | 'tracking_high_risk';
  sourceRefs: string[];
  tone: 'critical' | 'info' | 'warning';
}

export interface ProjectManagementLifecycleProjection {
  attentionQueue: ProjectManagementLifecycleAttentionItem[];
  projects: ProjectManagementLifecycleProjectionProject[];
  stageCounts: Record<ProjectLifecycleStage, number>;
}

const emptyStageCounts = (): Record<ProjectLifecycleStage, number> => ({
  approved: 0,
  archived: 0,
  draft: 0,
  prioritized: 0,
  rejected: 0,
  retrospective: 0,
  submitted: 0,
  tracking: 0,
  under_review: 0,
});

const buildEvent = (
  fact: ProjectManagementLifecycleProjectFact,
  occurredAt: string,
  type: Parameters<typeof createProjectLifecycleEvent>[0]['type'],
  payload?: Record<string, unknown>,
) =>
  createProjectLifecycleEvent({
    actorId: fact.ownerId ?? 'project-management-system',
    occurredAt,
    payload,
    projectId: fact.id,
    projectTitle: fact.projectTitle,
    sourceRefs: [...fact.sourceRefs, `channel:${fact.channelId}`],
    type,
  });

const buildEventsForFact = (fact: ProjectManagementLifecycleProjectFact, now: string) => {
  const submittedAt = fact.submittedAt ?? fact.approvedAt ?? fact.rejectedAt ?? fact.priorityPublishedAt ?? now;
  const events: ProjectLifecycleEvent[] = [buildEvent(fact, submittedAt, 'project.initiation_submitted')];

  if (fact.reviewStartedAt) {
    events.push(buildEvent(fact, fact.reviewStartedAt, 'project.review_started'));
  }

  if (fact.rejectedAt) {
    events.push(
      buildEvent(fact, fact.rejectedAt, 'project.initiation_rejected', {
        reason: fact.rejectionReason,
      }),
    );
    return events;
  }

  if (fact.approvedAt) {
    events.push(buildEvent(fact, fact.approvedAt, 'project.initiation_approved'));
  }

  if (fact.priorityPublishedAt || typeof fact.priorityRank === 'number') {
    events.push(
      buildEvent(fact, fact.priorityPublishedAt ?? now, 'project.priority_published', {
        priorityRank: fact.priorityRank,
      }),
    );
  }

  if (fact.tracking) {
    events.push(
      buildEvent(fact, fact.priorityPublishedAt ?? fact.approvedAt ?? now, 'project.execution_started', {
        progressPercent: fact.tracking.progressPercent,
        requirementDone: fact.tracking.requirementDone,
        requirementTotal: fact.tracking.requirementTotal,
        riskStars: fact.tracking.riskStars,
      }),
    );
  }

  if (fact.retrospective) {
    events.push(
      buildEvent(fact, fact.archivedAt ?? now, 'project.retrospective_started', {
        hasEffectEvidence: fact.retrospective.hasEffectEvidence,
        hasKnowledgeProposal: fact.retrospective.hasKnowledgeProposal,
      }),
    );

    if (fact.retrospective.isArchived || fact.archivedAt) {
      events.push(buildEvent(fact, fact.archivedAt ?? now, 'project.retrospective_archived'));
    }
  }

  return events;
};

const buildAttentionItems = (
  fact: ProjectManagementLifecycleProjectFact,
): ProjectManagementLifecycleAttentionItem[] => {
  const items: ProjectManagementLifecycleAttentionItem[] = [];

  if (fact.rejectedAt) {
    items.push({
      nextAction: '回到项目频道补齐 BRD、证据和委员会意见后再提交。',
      projectId: fact.id,
      projectTitle: fact.projectTitle,
      reason: fact.rejectionReason ?? '立项评审已退回。',
      reasonCode: 'initiation_rejected',
      sourceRefs: fact.sourceRefs,
      tone: 'critical',
    });
  }

  if (fact.tracking?.riskStars && fact.tracking.riskStars >= 4) {
    items.push({
      nextAction: '在项目跟进页打开风险详情，生成 PMO 协调或项目频道风险讨论。',
      projectId: fact.id,
      projectTitle: fact.projectTitle,
      reason: `${fact.tracking.riskStars} 星风险，需要管理者确认进度、资源或范围。`,
      reasonCode: 'tracking_high_risk',
      sourceRefs: fact.sourceRefs,
      tone: 'critical',
    });
  }

  if (fact.tracking && !fact.tracking.effectRecorded) {
    items.push({
      nextAction: '要求 Owner 补充上线效果、分析链接和样本口径。',
      projectId: fact.id,
      projectTitle: fact.projectTitle,
      reason: '项目已有执行进展，但效果回收仍为空。',
      reasonCode: 'tracking_effect_missing',
      sourceRefs: fact.sourceRefs,
      tone: 'warning',
    });
  }

  if (fact.retrospective?.hasEffectEvidence && !fact.retrospective.hasKnowledgeProposal) {
    items.push({
      nextAction: '由项目管理 Agent 提炼经验教训，并在项目频道确认后进入知识回流。',
      projectId: fact.id,
      projectTitle: fact.projectTitle,
      reason: '已有上线效果证据，但还缺少可验收的知识提案。',
      reasonCode: 'retrospective_learning_pending',
      sourceRefs: fact.sourceRefs,
      tone: 'info',
    });
  }

  return items;
};

const attentionWeight: Record<ProjectManagementLifecycleAttentionItem['reasonCode'], number> = {
  initiation_rejected: 70,
  retrospective_learning_pending: 40,
  tracking_effect_missing: 80,
  tracking_high_risk: 100,
};

export const buildProjectManagementLifecycleProjection = ({
  now,
  projects,
}: {
  now: string;
  projects: ProjectManagementLifecycleProjectFact[];
}): ProjectManagementLifecycleProjection => {
  const stageCounts = emptyStageCounts();
  const attentionQueue = projects.flatMap(buildAttentionItems).sort((left, right) => {
    const weightDelta = attentionWeight[right.reasonCode] - attentionWeight[left.reasonCode];

    return weightDelta || left.projectTitle.localeCompare(right.projectTitle, 'zh-CN');
  });

  const projectedProjects = projects.map((fact) => {
    const state = reduceProjectLifecycleState(buildEventsForFact(fact, now));
    stageCounts[state.stage] += 1;

    return {
      attentionCount: attentionQueue.filter((item) => item.projectId === fact.id).length,
      channelId: fact.channelId,
      currentStage: state.stage,
      id: fact.id,
      projectTitle: fact.projectTitle,
      sourceRefs: state.sourceRefs,
      summary: summarizeProjectLifecycleState(state),
      timeline: state.timeline,
    };
  });

  return {
    attentionQueue,
    projects: projectedProjects,
    stageCounts,
  };
};
