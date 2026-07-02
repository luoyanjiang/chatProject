import type {
  ProjectManagementAgentInput,
  ProjectManagementAgentTask,
} from './projectManagementAgent';
import type { ProjectManagementLifecycleProjectFact } from './projectManagementLifecycleProjection';

export interface ProjectManagementAgentQueueItem {
  agentInput: ProjectManagementAgentInput;
  expectedHumanConfirmation: string;
  id: string;
  priority: 'P0' | 'P1' | 'P2';
  projectId: string;
  projectTitle: string;
  reason: string;
  task: ProjectManagementAgentTask;
}

export interface ProjectManagementAgentQueue {
  items: ProjectManagementAgentQueueItem[];
  summary: {
    blocked: number;
    ready: number;
    total: number;
  };
}

const taskWeight: Record<ProjectManagementAgentTask, number> = {
  brd_review: 70,
  priority_parameter_suggestion: 60,
  retrospective_synthesis: 40,
  tracking_risk_review: 100,
};

const buildAgentInput = ({
  fact,
  task,
}: {
  fact: ProjectManagementLifecycleProjectFact;
  task: ProjectManagementAgentTask;
}): ProjectManagementAgentInput => ({
  actorId: 'project-management-agent',
  channelId: fact.channelId,
  context: {
    brdSummary: `项目 ${fact.projectTitle} 的 BRD 与立项材料来自 ${fact.sourceRefs.join('、')}。`,
    discussionSummary: `请优先参考项目频道 ${fact.channelId} 的评审讨论、Owner 补证和委员会意见。`,
    evidenceSummary: fact.rejectionReason
      ? `退回原因：${fact.rejectionReason}`
      : `证据来源：${fact.sourceRefs.join('、')}`,
    priorityModelSummary:
      typeof fact.priorityRank === 'number'
        ? `当前优先级排名 #${fact.priorityRank}，需要复核参数和资源承诺。`
        : undefined,
    requirementSummary: fact.tracking
      ? `需求 ${fact.tracking.requirementDone}/${fact.tracking.requirementTotal}，进度 ${fact.tracking.progressPercent}%，风险 ${fact.tracking.riskStars} 星，效果${
          fact.tracking.effectRecorded ? '已回收' : '待回收'
        }。`
      : undefined,
    retrospectiveSummary: fact.retrospective
      ? `效果证据${fact.retrospective.hasEffectEvidence ? '已具备' : '待补'}，知识提案${
          fact.retrospective.hasKnowledgeProposal ? '已生成' : '待生成'
        }，归档${fact.retrospective.isArchived ? '已完成' : '未完成'}。`
      : undefined,
    riskSummary: fact.tracking && fact.tracking.riskStars >= 4 ? `${fact.tracking.riskStars} 星高风险。` : undefined,
  },
  projectId: fact.id,
  projectOwner: fact.ownerId,
  projectTitle: fact.projectTitle,
  sourceRefs: [...fact.sourceRefs, `channel:${fact.channelId}`],
  task,
});

const queueItem = ({
  expectedHumanConfirmation,
  fact,
  priority,
  reason,
  task,
}: {
  expectedHumanConfirmation: string;
  fact: ProjectManagementLifecycleProjectFact;
  priority: ProjectManagementAgentQueueItem['priority'];
  reason: string;
  task: ProjectManagementAgentTask;
}): ProjectManagementAgentQueueItem => ({
  agentInput: buildAgentInput({ fact, task }),
  expectedHumanConfirmation,
  id: `project-agent-task-${fact.id}-${task}`,
  priority,
  projectId: fact.id,
  projectTitle: fact.projectTitle,
  reason,
  task,
});

const buildItemsForProject = (fact: ProjectManagementLifecycleProjectFact): ProjectManagementAgentQueueItem[] => {
  if (fact.retrospective?.isArchived || fact.archivedAt) {
    return [];
  }

  if (fact.tracking && (fact.tracking.riskStars >= 4 || !fact.tracking.effectRecorded)) {
    return [
      queueItem({
        expectedHumanConfirmation: 'PMO 确认风险动作后再写入项目频道或外部系统。',
        fact,
        priority: fact.tracking.riskStars >= 4 ? 'P0' : 'P1',
        reason:
          fact.tracking.riskStars >= 4
            ? `${fact.tracking.riskStars} 星风险需要复核资源、范围和交付阻塞。`
            : '项目已有进度但缺少上线效果回收。',
        task: 'tracking_risk_review',
      }),
    ];
  }

  if (fact.reviewStartedAt || (!fact.approvedAt && !fact.rejectedAt && fact.submittedAt && !fact.retrospective)) {
    return [
      queueItem({
        expectedHumanConfirmation: 'Owner 或评委确认 BRD 可评审后才能进入立项池投票。',
        fact,
        priority: 'P1',
        reason: '立项材料需要 AI 先审查目标、证据、假设和完成标准。',
        task: 'brd_review',
      }),
    ];
  }

  if (fact.approvedAt || typeof fact.priorityRank === 'number') {
    return [
      queueItem({
        expectedHumanConfirmation: '委员会确认参数后才能发布最新项目优先级。',
        fact,
        priority: 'P1',
        reason: '已通过立项，需要生成优先级模型参数建议和校准说明。',
        task: 'priority_parameter_suggestion',
      }),
    ];
  }

  if (fact.retrospective?.hasEffectEvidence && !fact.retrospective.hasKnowledgeProposal) {
    return [
      queueItem({
        expectedHumanConfirmation: '复盘人确认事实和经验边界后才能进入知识回流。',
        fact,
        priority: 'P2',
        reason: '已有上线效果证据，需要整理复盘框架和经验教训。',
        task: 'retrospective_synthesis',
      }),
    ];
  }

  return [];
};

export const buildProjectManagementAgentQueue = ({
  projects,
}: {
  now: string;
  projects: ProjectManagementLifecycleProjectFact[];
}): ProjectManagementAgentQueue => {
  const items = projects
    .flatMap(buildItemsForProject)
    .sort((left, right) => {
      const taskDelta = taskWeight[right.task] - taskWeight[left.task];
      const priorityDelta = left.priority.localeCompare(right.priority);

      return taskDelta || priorityDelta || left.projectTitle.localeCompare(right.projectTitle, 'zh-CN');
    });

  return {
    items,
    summary: {
      blocked: 0,
      ready: items.length,
      total: items.length,
    },
  };
};
