import type {
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementConnectorJob,
  ProjectManagementTargetSystem,
  ProductionPipeline,
  TransitionResult,
} from './types';
import type { WorkflowOutboxItem } from './workflowOutbox';

const makeHandoffAuditEvent = (
  action: TransitionResult<unknown>['auditEvent']['action'],
  actor: string,
  targetId: string,
  targetType: TransitionResult<unknown>['auditEvent']['targetType'],
  summary: string,
): TransitionResult<unknown>['auditEvent'] => ({
  id: `audit-${targetId}-${action}`,
  action,
  actor,
  targetId,
  targetType,
  summary,
  createdAt: new Date(0).toISOString(),
});

export function buildProjectHandoffPayload(
  projectPackage: ProjectInitiationPackage,
  pipeline: ProductionPipeline,
): ProjectHandoffPayload {
  const approved = projectPackage.status === 'approved' && pipeline.lifecycle === 'ready_for_production';
  const assumptionIds = projectPackage.assumptions.map((assumption) => assumption.id);
  const riskIds = projectPackage.risks.map((risk) => risk.id);
  const knowledgeIds = projectPackage.knowledgeLinks.map((link) => link.id);
  const traceability = projectPackage.traceability;
  const hypothesisStatements = projectPackage.hypothesisLedger.map(
    (hypothesis) => `${hypothesis.statement}（${hypothesis.status}）`,
  );
  const documentTraceability = {
    ideaId: projectPackage.ideaId,
    opportunityId: traceability.opportunityId,
    projectPackageId: projectPackage.packageId,
    pipelineId: pipeline.id,
    signalIds: traceability.signalIds,
    evidenceRefs: traceability.evidenceRefs,
    agentResearchArtifactIds: traceability.agentResearchArtifactIds,
    hypothesisIds: traceability.hypothesisIds,
    ontologyRefs: traceability.ontologyRefs,
    knowledgeInteractionIds: traceability.knowledgeInteractionIds,
    assumptionIds,
    riskIds,
    knowledgeIds,
    successMetrics: projectPackage.successMetrics,
  };
  const documents: ProjectHandoffPayload['documents'] = [
    {
      externalKey: `${projectPackage.packageId}-page-project-brief`,
      kind: 'project_page',
      title: `立项说明：${projectPackage.summary.title}`,
      body: [
        projectPackage.summary.oneLiner,
        '',
        `准备度：${projectPackage.summary.readinessScore}/100`,
        `建议：${projectPackage.summary.recommendation}`,
        `假设：${projectPackage.assumptions.map((assumption) => assumption.statement).join('；') || '无'}`,
        `风险：${projectPackage.risks.map((risk) => risk.description).join('；') || '无'}`,
        `指标：${projectPackage.successMetrics.join('；') || '待补充'}`,
        '',
        '来源链路',
        'Signal -> Opportunity -> Idea -> Evidence -> Hypotheses',
        `机会：${traceability.opportunityId ?? '未绑定机会'}`,
        `信号：${traceability.signalIds.join('、') || '无'}`,
        `Idea：${traceability.ideaId}`,
        `证据：${traceability.evidenceRefs.join('、') || '无'}`,
        `Agent 调研产物：${traceability.agentResearchArtifactIds?.join('、') || '无'}`,
        `假设：${traceability.hypothesisIds.join('、') || '无'}`,
        `本体引用：${traceability.ontologyRefs.join('、') || '待知识系统补齐'}`,
        `知识交互：${traceability.knowledgeInteractionIds.join('、') || '无'}`,
      ].join('\n'),
      labels: ['cognitive-os', projectPackage.projectType, 'project-page'],
      traceability: documentTraceability,
    },
    {
      externalKey: `${projectPackage.packageId}-doc-requirements`,
      kind: 'requirement_doc',
      title: `需求文档：${projectPackage.summary.title}`,
      body: [
        '业务目标',
        projectPackage.summary.oneLiner,
        '',
        '成功指标',
        ...projectPackage.successMetrics.map((metric) => `- ${metric}`),
        '',
        '关键假设',
        ...(hypothesisStatements.length > 0 ? hypothesisStatements.map((statement) => `- ${statement}`) : ['- 待补充']),
        '',
        '知识引用',
        ...(knowledgeIds.length > 0 ? knowledgeIds.map((knowledgeId) => `- ${knowledgeId}`) : ['- 待补充']),
        '',
        '约束与风险',
        ...projectPackage.risks.map((risk) => `- ${risk.description}`),
      ].join('\n'),
      labels: ['cognitive-os', projectPackage.projectType, 'requirements'],
      traceability: documentTraceability,
    },
    {
      externalKey: `${projectPackage.packageId}-doc-design`,
      kind: 'design_doc',
      title: `设计文档：${projectPackage.summary.title}`,
      body: [
        '方案与生产拆解',
        ...pipeline.workstreams.map((workstream) => `- ${workstream.name}：${workstream.objective}`),
        '',
        '本体与知识约束',
        ...(traceability.ontologyRefs.length > 0 ? traceability.ontologyRefs.map((ref) => `- ${ref}`) : ['- 待知识系统补齐']),
        '',
        '阶段门',
        ...pipeline.stageGates.map((gate) => `- ${gate.name}：${gate.criteria.join('；')}`),
      ].join('\n'),
      labels: ['cognitive-os', projectPackage.projectType, 'design'],
      traceability: documentTraceability,
    },
  ];

  return {
    id: `handoff-${pipeline.id}`,
    sourceSystem: 'cognitive-os',
    targetSystem: 'project-management-system',
    status: approved ? 'ready' : 'blocked',
    blockedReason: approved ? undefined : '项目尚未通过立项审批',
    project: {
      externalKey: projectPackage.packageId,
      title: projectPackage.summary.title,
      summary: projectPackage.summary.oneLiner,
      projectType: projectPackage.projectType,
      readinessScore: projectPackage.summary.readinessScore,
    },
    workItems: pipeline.workstreams.flatMap((workstream) =>
      workstream.tasks.map((task) => ({
        externalKey: task.id,
        title: task.title,
        description: task.objective,
        parentWorkstreamName: workstream.name,
        ownerRole: task.ownerRole,
        acceptanceCriteria: task.acceptanceCriteria,
        externalStatus: 'todo',
        labels: ['cognitive-os', projectPackage.projectType, workstream.name],
        traceability: {
          projectPackageId: projectPackage.packageId,
          pipelineId: pipeline.id,
          ideaId: projectPackage.ideaId,
          opportunityId: traceability.opportunityId,
          signalIds: traceability.signalIds,
          evidenceRefs: traceability.evidenceRefs,
          agentResearchArtifactIds: traceability.agentResearchArtifactIds,
          hypothesisIds: task.linkedAssumptionIds.length > 0 ? task.linkedAssumptionIds : [],
          ontologyRefs: traceability.ontologyRefs,
          knowledgeInteractionIds: traceability.knowledgeInteractionIds,
          assumptionIds: task.linkedAssumptionIds,
          riskIds: task.linkedRiskIds,
          knowledgeIds: task.linkedKnowledgeIds,
          successMetric: task.successMetric,
        },
      })),
    ),
    stageGates: pipeline.stageGates.map((gate) => ({
      externalKey: gate.id,
      name: gate.name,
      status: gate.status,
      criteria: gate.criteria,
    })),
    documents,
  };
}

export function submitProjectHandoff(
  handoff: ProjectHandoffPayload,
  actor: string,
): TransitionResult<ProjectHandoffPayload> {
  const canSend = handoff.status === 'ready';
  const item: ProjectHandoffPayload = {
    ...handoff,
    status: canSend ? 'sent' : handoff.status,
  };

  return {
    item,
    auditEvent: makeHandoffAuditEvent(
      canSend ? 'handoff.sent' : 'handoff.blocked',
      actor,
      handoff.id,
      'ProjectHandoffPayload',
      canSend
        ? `${actor}已将项目交接包推送到项目管理系统：${handoff.project.title}`
        : `${actor}尝试推送项目交接包但被阻止：${handoff.blockedReason ?? '交接包未就绪'}`,
    ),
  };
}

export type ProjectHandoffOperationStepKey = 'approval' | 'outbox' | 'connector' | 'receipt';
export type ProjectHandoffOperationStepStatus = 'done' | 'active' | 'blocked' | 'pending';
export type ProjectHandoffOperationHealth = 'healthy' | 'attention' | 'blocked';

export interface ProjectHandoffOperationStep {
  key: ProjectHandoffOperationStepKey;
  label: string;
  status: ProjectHandoffOperationStepStatus;
  detail: string;
  evidence: string;
}

export interface ProjectHandoffOperationTimeline {
  health: ProjectHandoffOperationHealth;
  completedCount: number;
  totalCount: number;
  currentStepLabel: string;
  externalProjectId?: string;
  blocker?: string;
  steps: ProjectHandoffOperationStep[];
}

export interface BuildProjectHandoffOperationTimelineInput {
  connectorJob?: ProjectManagementConnectorJob;
  handoffPayload: ProjectHandoffPayload;
  projectPackage: ProjectInitiationPackage;
  targetSystem: ProjectManagementTargetSystem;
  workflowOutboxItems: WorkflowOutboxItem[];
}

const statusLabel = {
  done: '已完成',
  active: '进行中',
  blocked: '阻塞',
  pending: '等待中',
} satisfies Record<ProjectHandoffOperationStepStatus, string>;

const mapOutboxStatus = (item?: WorkflowOutboxItem): ProjectHandoffOperationStepStatus => {
  if (!item) {
    return 'pending';
  }

  if (item.status === 'succeeded') {
    return 'done';
  }

  if (item.status === 'queued' || item.status === 'running') {
    return 'active';
  }

  return 'blocked';
};

const mapConnectorStatus = (job?: ProjectManagementConnectorJob): ProjectHandoffOperationStepStatus => {
  if (!job) {
    return 'pending';
  }

  if (job.status === 'succeeded') {
    return 'done';
  }

  if (job.status === 'queued' || job.status === 'running') {
    return 'active';
  }

  return 'blocked';
};

const mapReceiptStatus = (
  handoffPayload: ProjectHandoffPayload,
  job?: ProjectManagementConnectorJob,
): ProjectHandoffOperationStepStatus => {
  if (handoffPayload.status === 'sent' || job?.receipt?.status === 'accepted') {
    return 'done';
  }

  if (job?.receipt?.status === 'failed' || job?.receipt?.status === 'blocked') {
    return 'blocked';
  }

  return 'pending';
};

const findProjectHandoffOutboxItem = (
  workflowOutboxItems: WorkflowOutboxItem[],
  projectPackage: ProjectInitiationPackage,
  targetSystem: ProjectManagementTargetSystem,
) =>
  workflowOutboxItems.find(
    (item) =>
      item.kind === 'project_handoff' &&
      item.sourceId === projectPackage.packageId &&
      item.payload.targetSystem === targetSystem,
  );

const resolveCurrentStepLabel = (steps: ProjectHandoffOperationStep[]) => {
  const blocked = steps.find((step) => step.status === 'blocked');
  if (blocked) {
    return `${blocked.label}阻塞`;
  }

  const active = steps.find((step) => step.status === 'active');
  if (active) {
    return `${active.label}进行中`;
  }

  const pending = steps.find((step) => step.status === 'pending');
  if (pending) {
    return `等待${pending.label}`;
  }

  return '外部系统已回执';
};

export function buildProjectHandoffOperationTimeline({
  connectorJob,
  handoffPayload,
  projectPackage,
  targetSystem,
  workflowOutboxItems,
}: BuildProjectHandoffOperationTimelineInput): ProjectHandoffOperationTimeline {
  const outboxItem = findProjectHandoffOutboxItem(workflowOutboxItems, projectPackage, targetSystem);
  const approvalStatus: ProjectHandoffOperationStepStatus =
    projectPackage.status === 'approved' ? 'done' : projectPackage.status === 'rejected' ? 'blocked' : 'pending';
  const outboxStatus = mapOutboxStatus(outboxItem);
  const connectorStatus = mapConnectorStatus(connectorJob);
  const receiptStatus = mapReceiptStatus(handoffPayload, connectorJob);
  const blocker =
    outboxItem?.lastErrorMessage ??
    outboxItem?.blockedReason?.message ??
    connectorJob?.lastErrorMessage ??
    connectorJob?.receipt?.errorMessage ??
    handoffPayload.blockedReason;

  const steps: ProjectHandoffOperationStep[] = [
    {
      key: 'approval',
      label: '立项审批',
      status: approvalStatus,
      detail: projectPackage.status,
      evidence: projectPackage.packageId,
    },
    {
      key: 'outbox',
      label: 'Outbox 调度',
      status: outboxStatus,
      detail: outboxItem ? `${outboxItem.status} · ${outboxItem.attempts}/${outboxItem.maxAttempts}` : '尚未创建',
      evidence: outboxItem?.idempotencyKey ?? `project_handoff:${projectPackage.packageId}:${targetSystem}`,
    },
    {
      key: 'connector',
      label: '连接器作业',
      status: connectorStatus,
      detail: connectorJob ? `${connectorJob.status} · ${connectorJob.attempt}/${connectorJob.maxAttempts}` : '等待 worker 物化',
      evidence: connectorJob?.idempotencyKey ?? `${projectPackage.ideaId}:${targetSystem}`,
    },
    {
      key: 'receipt',
      label: '外部回执',
      status: receiptStatus,
      detail: connectorJob?.receipt?.status ?? handoffPayload.status,
      evidence: connectorJob?.receipt?.externalProjectId ?? '等待外部项目 ID',
    },
  ];
  const completedCount = steps.filter((step) => step.status === 'done').length;
  const health: ProjectHandoffOperationHealth = steps.some((step) => step.status === 'blocked')
    ? 'blocked'
    : completedCount === steps.length
      ? 'healthy'
      : 'attention';

  return {
    health,
    completedCount,
    totalCount: steps.length,
    currentStepLabel: resolveCurrentStepLabel(steps),
    externalProjectId: connectorJob?.receipt?.externalProjectId,
    blocker: health === 'blocked' ? blocker : undefined,
    steps,
  };
}

export const formatProjectHandoffOperationStepStatus = (status: ProjectHandoffOperationStepStatus) =>
  statusLabel[status];
