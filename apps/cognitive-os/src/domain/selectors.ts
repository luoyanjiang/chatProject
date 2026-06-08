import type {
  ActionItem,
  AuditEvent,
  AgentRoleTemplate,
  AgentTrace,
  AgentTraceProjection,
  AgentTraceToolCall,
  AgentRuntimeRun,
  AiEventPanelState,
  AiEventPanelContext,
  ChannelMember,
  KnowledgeCandidate,
  ProjectInitiationPackage,
  ProjectQualityGate,
  RiskLevel,
  TransitionResult,
} from './types';

const riskRank: Record<RiskLevel, number> = {
  L0: 0,
  L1: 1,
  L2: 2,
  L3: 3,
  L4: 4,
};

const priorityRank: Record<ActionItem['priority'], number> = {
  P0: 0,
  P1: 1,
  P2: 2,
  P3: 3,
};

export {
  buildChannelGovernancePolicy,
  buildChannelIdeaCandidate,
  buildChannelKnowledgePacket,
  buildChannelSummarySnapshot,
  buildChannelWorkspace,
  composeChannelMessage,
  evaluateAiActionPermission,
  reviewChannelIdeaCandidate,
  reviewChannelKnowledgePacket,
} from './channelWorkspaceSelectors';

export {
  buildIdeaResearchDossier,
  buildKnowledgeCandidates,
  buildProjectInitiationPackage,
  calculateReadinessScore,
  completeIdeaResearchDossier,
  evaluateProjectQualityGate,
  resolveProjectKnowledgeConflictRefs,
} from './ideaProjectReadiness';
export type {
  ProjectInitiationPackageBuildContext,
  ProjectQualityGateContext,
} from './ideaProjectReadiness';

const quietAiEventPanelActions = new Set<AuditEvent['action']>([
  'channel.member_invited',
  'channel.member_invitation_accepted',
  'channel.member_invitation_rejected',
  'channel.member_invitation_revoked',
  'channel.member_role_updated',
  'channel.member_removed',
  'channel.ai_role_added',
  'channel.ai_role_updated',
  'governance.approval_approved',
  'governance.approval_rejected',
]);

export function isAiEventPanelTriggerEvent(event: AuditEvent) {
  return !quietAiEventPanelActions.has(event.action);
}

export function resolveAiEventPanelState(
  auditEvents: AuditEvent[],
  userRequestedOpen: boolean,
  userDismissed = false,
): AiEventPanelState {
  const triggerEvents = auditEvents.filter(isAiEventPanelTriggerEvent);

  return {
    isVisible: userRequestedOpen || (triggerEvents.length > 0 && !userDismissed),
    triggerCount: triggerEvents.length,
    latestEvent: triggerEvents[0],
  };
}

export function buildAiEventPanelContext(event?: AuditEvent): AiEventPanelContext {
  if (!event) {
    return {
      sourceLabel: '暂无触发',
      primaryActionLabel: '打开频道',
      primaryView: 'channels',
      rationale: '还没有新的 AI 或人工确认事件，面板仅作为手动查看入口。',
    };
  }

  if (event.action === 'channel.ai_intervened') {
    return {
      sourceLabel: '频道讨论',
      primaryActionLabel: '打开每日洞察',
      primaryView: 'channels',
      primarySmartLink: 'summary',
      rationale: 'AI 已从讨论中捕获新的关系、场景或模式线索，需要频道管理员在每日洞察中确认。',
    };
  }

  if (event.targetType === 'ActionItem') {
    return {
      sourceLabel: '行动队列',
      primaryActionLabel: '查看行动队列',
      primaryView: 'actions',
      rationale: '人工已经处理行动建议，下一步适合检查队列状态和风险等级。',
    };
  }

  if (event.targetType === 'KnowledgeCandidate' || event.targetType === 'WorkOrderLearningEntry') {
    return {
      sourceLabel: '知识素材',
      primaryActionLabel: '查看知识素材',
      primaryView: 'knowledge',
      rationale: '事件涉及候选知识或执行学习，适合检查是否进入外部知识库。',
    };
  }

  if (event.targetType === 'ChannelKnowledgePacket') {
    return {
      sourceLabel: '频道知识素材',
      primaryActionLabel: '查看知识素材',
      primaryView: 'channels',
      primarySmartLink: 'knowledge',
      rationale: '频道管理员已处理频道知识素材，适合继续检查权限、证据链和知识库同步候选。',
    };
  }

  if (event.targetType === 'ChannelIdeaCandidate') {
    return {
      sourceLabel: '频道 Idea 候选',
      primaryActionLabel: '查看 Idea 池',
      primaryView: 'ideas',
      rationale: '频道管理员已处理 Idea 候选，适合继续进行 AI 辅助调研论证和立项准备度评估。',
    };
  }

  if (event.targetType === 'IdeaResearchDossier') {
    return {
      sourceLabel: 'AI 调研论证',
      primaryActionLabel: '查看立项包',
      primaryView: 'package',
      rationale: 'AI 已完成 Idea 调研论证，适合检查质量门并决定是否提交立项审批。',
    };
  }

  if (event.targetType === 'ProjectInitiationPackage') {
    return {
      sourceLabel: '立项流程',
      primaryActionLabel: '查看立项包',
      primaryView: 'package',
      rationale: '事件涉及立项包审批状态，适合继续检查质量门和审批结果。',
    };
  }

  if (event.targetType === 'ProjectManagementConnectorJob' || event.targetType === 'ProjectManagementConnectorReceipt') {
    return {
      sourceLabel: '连接器作业',
      primaryActionLabel: '查看连接器作业',
      primaryView: 'jobs',
      rationale: '事件来自外部项目管理系统连接器，适合查看投递、重试和失败原因。',
    };
  }

  if (event.targetType === 'ProductionWorkOrder') {
    return {
      sourceLabel: '生产工单',
      primaryActionLabel: '查看生产工单',
      primaryView: 'workOrders',
      rationale: '事件来自生产工单状态变化，适合检查产物、审批和执行学习。',
    };
  }

  return {
    sourceLabel: 'AI 事件',
    primaryActionLabel: '查看上下文',
    primaryView: 'channels',
    rationale: '该事件需要回到相关业务上下文继续确认。',
  };
}

export function getActionItemsByRisk(actions: ActionItem[], minimumRiskLevel: RiskLevel) {
  return actions
    .filter((action) => riskRank[action.riskLevel] >= riskRank[minimumRiskLevel])
    .sort((left, right) => priorityRank[left.priority] - priorityRank[right.priority]);
}

const agentRoleTemplates: AgentRoleTemplate[] = [
  {
    id: 'agent-role-opportunity-observer',
    name: '机会观察员',
    responsibility: '发现信号、知识缺口和主题升温。',
    defaultMode: '观察',
    allowedTaskKinds: ['daily_summary', 'discussion_intervention'],
    maxRiskLevel: 'L1',
    primaryOutput: 'Signal / Opportunity candidate',
    handoffTargets: ['Signal', 'Opportunity'],
    autonomyBoundary: '只生成候选信号，不直接创建正式立项。',
  },
  {
    id: 'agent-role-researcher',
    name: '研究员',
    responsibility: '调研内部外部证据，形成可行性论证。',
    defaultMode: '响应',
    allowedTaskKinds: ['idea_research', 'discussion_intervention'],
    maxRiskLevel: 'L2',
    primaryOutput: 'IdeaResearchDossier',
    handoffTargets: ['IdeaResearchDossier', 'ValidationDossier'],
    autonomyBoundary: '输出调研论证，需人类确认后改变 Idea 状态。',
  },
  {
    id: 'agent-role-devils-advocate',
    name: '反方审查员',
    responsibility: '寻找反证、失败案例和风险。',
    defaultMode: '协作',
    allowedTaskKinds: ['discussion_intervention', 'idea_research'],
    maxRiskLevel: 'L2',
    primaryOutput: 'CounterEvidence',
    handoffTargets: ['ValidationDossier', 'RiskRegister'],
    autonomyBoundary: '可主动提示风险，但不能阻断流程，只能生成质量门建议。',
  },
  {
    id: 'agent-role-ontology-liaison',
    name: '本体联络员',
    responsibility: '调用知识平台映射本体、案例和复用模式。',
    defaultMode: '响应',
    allowedTaskKinds: ['idea_research', 'daily_summary'],
    maxRiskLevel: 'L2',
    primaryOutput: 'KnowledgeInteractionRecord',
    handoffTargets: ['KnowledgeInteractionRecord', 'ChannelKnowledgePacket'],
    autonomyBoundary: '只同步候选知识和冲突提示，不能直接覆盖稳定知识。',
  },
  {
    id: 'agent-role-facilitator',
    name: '主持人',
    responsibility: '收敛讨论、生成决策和行动。',
    defaultMode: '协作',
    allowedTaskKinds: ['discussion_intervention', 'daily_summary'],
    maxRiskLevel: 'L2',
    primaryOutput: 'Decision summary',
    handoffTargets: ['ActionItem', 'ChannelMessage'],
    autonomyBoundary: '可推动议程，但高风险动作必须进入审批。',
  },
  {
    id: 'agent-role-project-translator',
    name: '项目转译员',
    responsibility: '把 Idea 转成立项包、项目交接和生产工单。',
    defaultMode: '响应',
    allowedTaskKinds: ['idea_research', 'discussion_intervention'],
    maxRiskLevel: 'L2',
    primaryOutput: 'Project package and handoff',
    handoffTargets: ['ProjectInitiationPackage', 'ProjectHandoffPayload', 'ProductionWorkOrder'],
    autonomyBoundary: '可生成交接包，外部项目系统写入必须审批和走 connector job。',
  },
  {
    id: 'agent-role-review-coach',
    name: '复盘教练',
    responsibility: '组织复盘和学习回流。',
    defaultMode: '协作',
    allowedTaskKinds: ['discussion_intervention', 'daily_summary'],
    maxRiskLevel: 'L2',
    primaryOutput: 'LearningLoopReview',
    handoffTargets: ['ReviewKnowledgeIntakePackage', 'Signal'],
    autonomyBoundary: '可生成复盘建议和知识 intake，正式知识入库需确认。',
  },
];

const agentToolCallsByTaskKind: Record<AgentRuntimeRun['taskKind'], string[]> = {
  daily_summary: ['channel.read', 'summary.diff', 'insight.publish'],
  discussion_intervention: ['channel.read', 'policy.evaluate', 'message.compose'],
  idea_research: ['knowledge.search', 'external.scan', 'evidence.synthesize'],
};

export function buildAgentRoleTemplates() {
  return agentRoleTemplates.map((template) => ({ ...template, handoffTargets: [...template.handoffTargets] }));
}

const resolveAgentTemplate = (run: AgentRuntimeRun, members: ChannelMember[]) => {
  const member = members.find((item) => item.kind === 'ai' && (item.name === run.actor || run.actor.includes(item.name)));
  const roleName = member?.role ?? run.actor;
  const template =
    agentRoleTemplates.find((item) => roleName.includes(item.name) || run.actor.includes(item.name)) ??
    agentRoleTemplates.find((item) => item.allowedTaskKinds.includes(run.taskKind)) ??
    agentRoleTemplates[0];

  return { member, template };
};

const buildAgentToolCalls = (run: AgentRuntimeRun): AgentTraceToolCall[] =>
  agentToolCallsByTaskKind[run.taskKind].map((toolName, index) => ({
    toolName,
    status: run.status === 'failed' ? 'failed' : run.status === 'blocked' ? 'blocked' : 'succeeded',
    latencyMs: run.completedAt ? 120 + index * 80 : undefined,
  }));

const nextAgentAction = (run: AgentRuntimeRun, template: AgentRoleTemplate) => {
  if (run.status === 'blocked' || run.approvalStatus === 'pending') {
    return template.id === 'agent-role-project-translator' ? '等待审批后推送项目交接' : '等待审批或人工解除阻塞';
  }

  if (run.taskKind === 'idea_research') {
    return '提交调研论证给人类确认';
  }

  if (run.taskKind === 'daily_summary') {
    return '发布频道每日洞察';
  }

  return '写入频道讨论并等待反馈';
};

export function buildAgentTraceProjection(
  runs: AgentRuntimeRun[],
  members: ChannelMember[] = [],
): AgentTraceProjection {
  const traces: AgentTrace[] = runs.map((run) => {
    const { member, template } = resolveAgentTemplate(run, members);
    const requiresApproval =
      riskRank[run.riskLevel] > riskRank[template.maxRiskLevel] || run.approvalStatus !== 'not_required';

    return {
      id: `trace-${run.id}`,
      runId: run.id,
      roleTemplateId: template.id,
      agentRole: template.name,
      triggerType: run.taskKind,
      triggerObjectId: run.ideaId ?? run.channelId ?? run.id,
      channelId: run.channelId,
      ideaId: run.ideaId,
      inputRefs: run.inputRefs,
      toolCalls: buildAgentToolCalls(run),
      outputRefs: run.outputRefs,
      riskLevel: run.riskLevel,
      approvalStatus: run.approvalStatus,
      status: run.status,
      startedAt: run.startedAt,
      completedAt: run.completedAt,
      policy: {
        participationMode: member?.aiMode ?? template.defaultMode,
        maxRiskLevel: template.maxRiskLevel,
        requiresApproval,
        evidenceRequired: run.taskKind === 'idea_research' || run.riskLevel !== 'L0',
      },
      handoffMetadata: {
        targetRole: template.handoffTargets[0],
        nextAction: nextAgentAction(run, template),
        outputSummary:
          run.outputRefs.length > 0
            ? `已生成 ${run.outputRefs.length} 个输出引用。`
            : run.error ?? '尚未生成输出。',
      },
    };
  });
  const latestTrace = traces.reduce<AgentTrace | undefined>(
    (latest, trace) => (!latest || trace.startedAt > latest.startedAt ? trace : latest),
    undefined,
  );

  return {
    total: traces.length,
    byRole: traces.reduce<Record<string, number>>(
      (summary, trace) => ({ ...summary, [trace.agentRole]: (summary[trace.agentRole] ?? 0) + 1 }),
      {},
    ),
    highRiskCount: traces.filter((trace) => riskRank[trace.riskLevel] >= riskRank.L3).length,
    approvalRequiredCount: traces.filter((trace) => trace.policy.requiresApproval).length,
    latestTraceId: latestTrace?.id,
    traces,
  };
}

const makeAuditEvent = (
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

export function transitionActionItem(
  actionItem: ActionItem,
  decision: 'approve' | 'reject',
  actor: string,
  options: { rejectionReason?: string } = {},
): TransitionResult<ActionItem> {
  const approved = decision === 'approve';
  const item: ActionItem = {
    ...actionItem,
    status: approved ? 'Approved' : 'Rejected',
  };
  const reasonSuffix = !approved && options.rejectionReason ? `，原因：${options.rejectionReason}` : '';

  return {
    item,
    auditEvent: makeAuditEvent(
      approved ? 'action.approved' : 'action.rejected',
      actor,
      actionItem.id,
      'ActionItem',
      `${actor}${approved ? '批准' : '驳回'}行动项：${actionItem.title}${reasonSuffix}`,
    ),
  };
}

export function reviewKnowledgeCandidate(
  candidate: KnowledgeCandidate,
  decision: 'approve' | 'reject',
  actor: string,
): TransitionResult<KnowledgeCandidate> {
  const approved = decision === 'approve';
  const item: KnowledgeCandidate = {
    ...candidate,
    reviewStatus: approved ? 'approved' : 'rejected',
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      approved ? 'knowledge.approved' : 'knowledge.rejected',
      actor,
      candidate.id,
      'KnowledgeCandidate',
      `${actor}${approved ? '确认' : '驳回'}知识候选：${candidate.title}`,
    ),
  };
}

export function submitProjectPackageForApproval(
  projectPackage: ProjectInitiationPackage,
  qualityGate: ProjectQualityGate,
  actor: string,
): TransitionResult<ProjectInitiationPackage> {
  const canSubmit = qualityGate.canCreateDraft;
  const item: ProjectInitiationPackage = {
    ...projectPackage,
    status: canSubmit ? 'pending_approval' : projectPackage.status,
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      canSubmit ? 'project.submitted_for_approval' : 'project.submission_blocked',
      actor,
      projectPackage.packageId,
      'ProjectInitiationPackage',
      canSubmit
        ? `${actor}提交立项包进入审批：${projectPackage.summary.title}`
        : `${actor}尝试提交立项包但质量门未通过：${qualityGate.blockers.join('、')}`,
    ),
  };
}

export function approveProjectPackage(
  projectPackage: ProjectInitiationPackage,
  actor: string,
): TransitionResult<ProjectInitiationPackage> {
  const canApprove = projectPackage.status === 'pending_approval';
  const item: ProjectInitiationPackage = {
    ...projectPackage,
    status: canApprove ? 'approved' : projectPackage.status,
  };

  return {
    item,
    auditEvent: makeAuditEvent(
      canApprove ? 'project.approved' : 'project.approval_blocked',
      actor,
      projectPackage.packageId,
      'ProjectInitiationPackage',
      canApprove
        ? `${actor}批准立项包进入生产 pipeline：${projectPackage.summary.title}`
        : `${actor}尝试批准立项包但当前状态不可批准：${projectPackage.status}`,
    ),
  };
}

export {
  buildLearningLoopImpact,
  buildLearningLoopReview,
  buildProductionActivationPlan,
  buildProductionPipeline,
  buildProductionWorkOrders,
  buildWorkOrderLearningEntries,
  summarizeProductionWorkOrders,
  summarizeWorkOrderLearningEntries,
  syncWorkOrderLearningEntry,
  transitionProductionWorkOrder,
} from './productionLifecycle';

export {
  buildPostLaunchAnalysisModel,
  buildPostLaunchReviewSession,
  buildProductionSystemStatusRecord,
  buildReviewKnowledgeIntakePackage,
  promoteLearningReviewAction,
} from './postLaunchReview';

export {
  buildProjectHandoffPayload,
  submitProjectHandoff,
} from './handoffOperations';

export {
  buildProjectManagementConnectorJob,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorReadiness,
  buildProjectManagementConnectorRequest,
  getProjectManagementConnectorJobsByStatus,
  listProjectManagementConnectorDefinitions,
  retryProjectManagementConnectorJob,
  runProjectManagementConnectorJob,
  submitProjectManagementConnectorRequest,
  summarizeProjectManagementConnectorJobs,
} from './projectManagementConnectors';
