export type ProjectLifecycleStage =
  | 'archived'
  | 'approved'
  | 'draft'
  | 'prioritized'
  | 'rejected'
  | 'retrospective'
  | 'submitted'
  | 'tracking'
  | 'under_review';

export type ProjectLifecycleEventType =
  | 'project.execution_started'
  | 'project.initiation_approved'
  | 'project.initiation_rejected'
  | 'project.initiation_submitted'
  | 'project.priority_published'
  | 'project.retrospective_archived'
  | 'project.retrospective_started'
  | 'project.review_started';

export interface ProjectLifecycleEvent {
  actorId: string;
  id: string;
  idempotencyKey: string;
  occurredAt: string;
  payload?: Record<string, unknown>;
  projectId: string;
  projectTitle: string;
  sourceRefs: string[];
  stageAfter: ProjectLifecycleStage;
  type: ProjectLifecycleEventType;
}

export interface ProjectLifecycleEventInput {
  actorId: string;
  occurredAt: string;
  payload?: Record<string, unknown>;
  projectId: string;
  projectTitle: string;
  sourceRefs: string[];
  type: ProjectLifecycleEventType;
}

export interface ProjectLifecycleState {
  eventCount: number;
  lastEvent?: ProjectLifecycleEvent;
  projectId?: string;
  projectTitle?: string;
  sourceRefs: string[];
  stage: ProjectLifecycleStage;
  timeline: ProjectLifecycleEvent[];
}

export interface ProjectLifecycleSummary {
  label: string;
  nextAction: string;
  tone: 'critical' | 'info' | 'success' | 'warning';
}

const stageAfterByEventType: Record<ProjectLifecycleEventType, ProjectLifecycleStage> = {
  'project.execution_started': 'tracking',
  'project.initiation_approved': 'approved',
  'project.initiation_rejected': 'rejected',
  'project.initiation_submitted': 'submitted',
  'project.priority_published': 'prioritized',
  'project.retrospective_archived': 'archived',
  'project.retrospective_started': 'retrospective',
  'project.review_started': 'under_review',
};

const lifecycleSummaryByStage: Record<ProjectLifecycleStage, ProjectLifecycleSummary> = {
  approved: {
    label: '立项通过',
    nextAction: '进入优先级管理，由委员会校准模型参数和资源承诺。',
    tone: 'success',
  },
  archived: {
    label: '复盘归档',
    nextAction: '沉淀经验教训，回流 OntoCore 并校准后续项目判断。',
    tone: 'success',
  },
  draft: {
    label: '项目草稿',
    nextAction: '在项目频道继续讨论并完善 BRD Canvas。',
    tone: 'info',
  },
  prioritized: {
    label: '已发布优先级',
    nextAction: '进入项目跟进，关注需求完成、资源压力、风险和上线效果。',
    tone: 'info',
  },
  rejected: {
    label: '立项退回',
    nextAction: '回到项目频道补齐 BRD、证据和委员会意见后再提交。',
    tone: 'critical',
  },
  retrospective: {
    label: '复盘中',
    nextAction: '由项目频道生成复盘文档，项目管理频道验收材料和经验教训。',
    tone: 'warning',
  },
  submitted: {
    label: '已提交立项',
    nextAction: '发起项目评审讨论，邀请评委投票、评论并形成结论。',
    tone: 'warning',
  },
  tracking: {
    label: '项目跟进',
    nextAction: '跟踪需求完成、上线内容、沟通问题、风险星级和效果回收。',
    tone: 'info',
  },
  under_review: {
    label: '评审中',
    nextAction: '在评审讨论线程收敛意见、投票和补证要求。',
    tone: 'warning',
  },
};

const sanitizeEventIdPart = (value: string) => value.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export const createProjectLifecycleEvent = (input: ProjectLifecycleEventInput): ProjectLifecycleEvent => {
  const idempotencyKey = `${input.projectId}:${input.type}:${input.occurredAt}`;

  return {
    actorId: input.actorId,
    id: `event-${sanitizeEventIdPart(input.projectId)}-${sanitizeEventIdPart(input.type)}-${sanitizeEventIdPart(
      input.occurredAt,
    )}`,
    idempotencyKey,
    occurredAt: input.occurredAt,
    payload: input.payload ? { ...input.payload } : undefined,
    projectId: input.projectId,
    projectTitle: input.projectTitle,
    sourceRefs: [...input.sourceRefs],
    stageAfter: stageAfterByEventType[input.type],
    type: input.type,
  };
};

export const reduceProjectLifecycleState = (events: ProjectLifecycleEvent[]): ProjectLifecycleState => {
  const uniqueEventsByKey = new Map<string, ProjectLifecycleEvent>();

  for (const event of events) {
    if (!uniqueEventsByKey.has(event.idempotencyKey)) {
      uniqueEventsByKey.set(event.idempotencyKey, event);
    }
  }

  const timeline = [...uniqueEventsByKey.values()].sort(
    (left, right) => new Date(left.occurredAt).getTime() - new Date(right.occurredAt).getTime(),
  );
  const lastEvent = timeline[timeline.length - 1];
  const sourceRefs = Array.from(new Set(timeline.flatMap((event) => event.sourceRefs)));

  return {
    eventCount: timeline.length,
    lastEvent,
    projectId: lastEvent?.projectId,
    projectTitle: lastEvent?.projectTitle,
    sourceRefs,
    stage: lastEvent?.stageAfter ?? 'draft',
    timeline,
  };
};

export const summarizeProjectLifecycleState = (state: ProjectLifecycleState): ProjectLifecycleSummary =>
  lifecycleSummaryByStage[state.stage];
