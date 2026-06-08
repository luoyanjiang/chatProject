import type {
  ActionItem,
  AssumptionStatus,
  AuditEvent,
  AgentRoleTemplate,
  AgentTrace,
  AgentTraceProjection,
  AgentTraceToolCall,
  AgentRuntimeRun,
  AiEventPanelState,
  AiEventPanelContext,
  ChannelMember,
  CognitiveDiff,
  EvidenceGraph,
  EvidenceGraphLink,
  HypothesisRecord,
  IdeaResearchCompletionResult,
  IdeaResearchDossier,
  IdeaResearchRecommendation,
  IdeaRecord,
  KnowledgeCandidate,
  KnowledgeInteractionRecord,
  ProjectInitiationDecisionLogEntry,
  ProjectInitiationPackage,
  ProjectQualityGate,
  ReadinessScore,
  RiskLevel,
  Opportunity,
  Signal,
  TransitionResult,
} from './types';
import { buildIdeaResearchPlaybookSnapshot } from './researchPlaybooks';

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

const assumptionWeights: Record<AssumptionStatus, number> = {
  validated: 100,
  supported: 70,
  'needs-experiment': 55,
  unverified: 50,
  contradicted: 20,
  invalidated: 0,
};

const average = (values: number[]) => {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

const uniqueStrings = (values: Array<string | undefined>) =>
  [...new Set(values.filter((value): value is string => Boolean(value)))];

const compactDate = (isoString: string) => isoString.slice(0, 10);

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

const scoreRecommendation = (score: number): ReadinessScore['recommendation'] => {
  if (score >= 85) {
    return 'Ready for Project';
  }

  if (score >= 70) {
    return 'Run Experiment First';
  }

  if (score >= 55) {
    return 'Need More Research';
  }

  return 'Do Not Proceed';
};

export function calculateReadinessScore(idea: IdeaRecord): ReadinessScore {
  const dimensions: ReadinessScore['dimensions'] = {
    evidenceStrength: Math.round(average(idea.evidence.map((evidence) => evidence.strength * 100))),
    assumptionConfidence: Math.round(average(idea.assumptions.map((assumption) => assumptionWeights[assumption.status]))),
    metricClarity: Math.min(60 + idea.successMetrics.length * 15, 90),
    riskReadiness: idea.risks.length > 0 ? 75 : 45,
    knowledgeCoverage: idea.knowledgeLinks.length > 0 ? 80 : 40,
    scopeClarity: idea.productType ? 85 : 50,
  };

  const rawScore = average(Object.values(dimensions));
  const evidenceVolumePenalty = idea.evidence.length < 2 ? 2 : 0;
  const overall = Math.round(rawScore - evidenceVolumePenalty);

  return {
    overall,
    recommendation: scoreRecommendation(overall),
    dimensions,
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

export interface ProjectInitiationPackageBuildContext {
  opportunity?: Opportunity;
  signals?: Signal[];
  hypotheses?: HypothesisRecord[];
  evidenceGraph?: EvidenceGraph;
  decisionLog?: ProjectInitiationDecisionLogEntry[];
  knowledgeConflictRefs?: string[];
}

export type ProjectQualityGateContext = Pick<
  ProjectInitiationPackageBuildContext,
  'evidenceGraph' | 'hypotheses' | 'knowledgeConflictRefs'
>;

const knowledgeConflictKeywords = ['冲突', 'conflict', 'contradiction', '不一致'];
const activeKnowledgeConflictStatuses = new Set<KnowledgeInteractionRecord['status']>(['received', 'proposed', 'failed']);

const hasKnowledgeConflictSignal = (record: KnowledgeInteractionRecord) =>
  activeKnowledgeConflictStatuses.has(record.status) &&
  (record.status === 'failed' ||
    knowledgeConflictKeywords.some((keyword) => record.summary.toLocaleLowerCase().includes(keyword)));

const hasSharedKnowledgeRef = (recordRefs: string[], projectRefs: Set<string>) =>
  recordRefs.some((ref) => projectRefs.has(ref));

export function resolveProjectKnowledgeConflictRefs({
  idea,
  interactions,
  opportunity,
}: {
  idea: IdeaRecord;
  interactions: KnowledgeInteractionRecord[];
  opportunity?: Opportunity;
}) {
  const projectKnowledgeRefs = new Set([
    ...idea.knowledgeLinks,
    ...(opportunity?.ontologyRefs ?? []),
    ...(opportunity?.knowledgeInteractionIds ?? []),
  ]);

  return uniqueStrings(
    interactions
      .filter((record) => {
        if (!hasKnowledgeConflictSignal(record)) {
          return false;
        }

        return (
          Boolean(opportunity && record.opportunityId === opportunity.id) ||
          Boolean(opportunity?.knowledgeInteractionIds.includes(record.id)) ||
          hasSharedKnowledgeRef(record.ontologyRefs, projectKnowledgeRefs) ||
          hasSharedKnowledgeRef(record.knowledgeBaseRef ? [record.knowledgeBaseRef] : [], projectKnowledgeRefs) ||
          record.sourceRefs.some((ref) => ref.includes(idea.id))
        );
      })
      .map((record) => record.id),
  );
}

const signalMatchesIdeaOrOpportunity = (signal: Signal, idea: IdeaRecord, opportunity?: Opportunity) =>
  signal.relatedIdeaIds.includes(idea.id) ||
  signal.channelIds.includes(idea.sourceChannelId) ||
  Boolean(opportunity?.signalIds.includes(signal.id));

const agentResearchArtifactEvidencePrefix = 'ev-agent-artifact-';

const deriveAgentResearchArtifactIds = (evidenceRefs: string[]) =>
  uniqueStrings(
    evidenceRefs
      .filter((ref) => ref.startsWith(agentResearchArtifactEvidencePrefix))
      .map((ref) => ref.replace(agentResearchArtifactEvidencePrefix, '')),
  );

const buildProjectHypothesisLedger = (idea: IdeaRecord, hypotheses?: HypothesisRecord[]) => {
  if (hypotheses) {
    return hypotheses.map((hypothesis) => ({
      id: hypothesis.id,
      statement: hypothesis.statement,
      status: hypothesis.status,
      evidenceRefs: hypothesis.evidenceRefs,
      ontologyRefs: hypothesis.ontologyRefs,
      ownerRole: hypothesis.ownerRole,
    }));
  }

  return idea.assumptions.map((assumption) => ({
    id: assumption.id,
    statement: assumption.label,
    status: assumption.status,
    evidenceRefs: idea.evidence.map((evidence) => evidence.id),
    ontologyRefs: [] as string[],
  }));
};

const buildProjectTraceability = (
  idea: IdeaRecord,
  context: ProjectInitiationPackageBuildContext,
) => {
  const matchingSignals = (context.signals ?? []).filter((signal) =>
    signalMatchesIdeaOrOpportunity(signal, idea, context.opportunity),
  );
  const signalIds = uniqueStrings([...(context.opportunity?.signalIds ?? []), ...matchingSignals.map((signal) => signal.id)]);
  const hypothesisLedger = buildProjectHypothesisLedger(idea, context.hypotheses);
  const evidenceRefs = uniqueStrings([
    ...idea.evidence.map((evidence) => evidence.id),
    ...(context.opportunity?.evidenceRefs ?? []),
    ...matchingSignals.flatMap((signal) => signal.evidenceRefs),
    ...hypothesisLedger.flatMap((hypothesis) => hypothesis.evidenceRefs),
  ]);
  const ontologyRefs = uniqueStrings([
    ...(context.opportunity?.ontologyRefs ?? []),
    ...matchingSignals.flatMap((signal) => signal.ontologyRefs),
    ...hypothesisLedger.flatMap((hypothesis) => hypothesis.ontologyRefs),
    ...(context.evidenceGraph?.ontologyRefs ?? []),
  ]);

  return {
    ideaId: idea.id,
    opportunityId: context.opportunity?.id,
    signalIds,
    evidenceRefs,
    agentResearchArtifactIds: deriveAgentResearchArtifactIds(evidenceRefs),
    hypothesisIds: uniqueStrings([
      ...(context.opportunity?.hypothesisIds ?? []),
      ...hypothesisLedger.map((hypothesis) => hypothesis.id),
    ]),
    ontologyRefs,
    knowledgeLinkIds: idea.knowledgeLinks,
    knowledgeInteractionIds: context.opportunity?.knowledgeInteractionIds ?? [],
  };
};

const buildProjectEvidenceGraph = (
  idea: IdeaRecord,
  context: ProjectInitiationPackageBuildContext,
  traceability: ProjectInitiationPackage['traceability'],
): EvidenceGraph => {
  const opportunityNode = traceability.opportunityId ? [`opportunity:${traceability.opportunityId}`] : [];
  const hypothesisNodes = traceability.hypothesisIds.map((id) => `hypothesis:${id}`);
  const signalNodes = traceability.signalIds.map((id) => `signal:${id}`);
  const evidenceNodes = traceability.evidenceRefs.map((id) => `evidence:${id}`);
  const agentResearchArtifactNodes = (traceability.agentResearchArtifactIds ?? []).map(
    (id) => `agent_research_artifact:${id}`,
  );
  const counterEvidenceNodes = (idea.counterEvidence ?? []).map((counterEvidence) => `counter_evidence:${counterEvidence.id}`);
  const knowledgeNodes = traceability.knowledgeLinkIds.map((id) => `knowledge:${id}`);
  const baseLinks = context.evidenceGraph?.links ?? [];
  const evidenceLinks: EvidenceGraphLink[] = traceability.evidenceRefs.flatMap((evidenceId) =>
    traceability.hypothesisIds.map((hypothesisId) => ({
      id: `link-${idea.id}-${evidenceId}-${hypothesisId}`,
      fromRef: `evidence:${evidenceId}`,
      toRef: `hypothesis:${hypothesisId}`,
      relationship: 'supports' as const,
      confidence: idea.evidence.find((evidence) => evidence.id === evidenceId)?.strength ?? 0.7,
    })),
  );
  const agentArtifactEvidenceLinks: EvidenceGraphLink[] = (traceability.agentResearchArtifactIds ?? []).flatMap(
    (artifactId) => {
      const evidenceId = `${agentResearchArtifactEvidencePrefix}${artifactId}`;
      const evidence = idea.evidence.find((item) => item.id === evidenceId);

      if (!evidence) {
        return [];
      }

      return [
        {
          id: `link-${idea.id}-${artifactId}-${evidenceId}`,
          fromRef: `agent_research_artifact:${artifactId}`,
          toRef: `evidence:${evidenceId}`,
          relationship: 'derived_from' as const,
          confidence: evidence.strength,
        },
      ];
    },
  );
  const opportunityLinks: EvidenceGraphLink[] = traceability.opportunityId
    ? traceability.signalIds.map((signalId) => ({
        id: `link-${idea.id}-${signalId}-${traceability.opportunityId}`,
        fromRef: `signal:${signalId}`,
        toRef: `opportunity:${traceability.opportunityId}`,
        relationship: 'derived_from' as const,
        confidence: 0.8,
      }))
    : [];
  const counterEvidenceLinks: EvidenceGraphLink[] = (idea.counterEvidence ?? []).flatMap((counterEvidence) =>
    traceability.hypothesisIds.map((hypothesisId) => ({
      id: `link-${idea.id}-${counterEvidence.id}-${hypothesisId}`,
      fromRef: `counter_evidence:${counterEvidence.id}`,
      toRef: `hypothesis:${hypothesisId}`,
      relationship: 'contradicts' as const,
      confidence: counterEvidence.strength,
    })),
  );

  return {
    id: context.evidenceGraph?.id ?? `graph-${context.opportunity?.id ?? idea.id}`,
    opportunityId: context.evidenceGraph?.opportunityId ?? context.opportunity?.id ?? `opportunity-${idea.id}`,
    nodeRefs: uniqueStrings([
      ...(context.evidenceGraph?.nodeRefs ?? []),
      ...signalNodes,
      ...opportunityNode,
      `idea:${idea.id}`,
      ...evidenceNodes,
      ...agentResearchArtifactNodes,
      ...counterEvidenceNodes,
      ...hypothesisNodes,
      ...knowledgeNodes,
    ]),
    links: [...baseLinks, ...evidenceLinks, ...agentArtifactEvidenceLinks, ...counterEvidenceLinks, ...opportunityLinks],
    ontologyRefs: uniqueStrings([...(context.evidenceGraph?.ontologyRefs ?? []), ...traceability.ontologyRefs]),
    updatedAt: context.evidenceGraph?.updatedAt ?? context.opportunity?.updatedAt ?? new Date(0).toISOString(),
  };
};

const buildDefaultProjectDecisionLog = (
  idea: IdeaRecord,
  traceability: ProjectInitiationPackage['traceability'],
): ProjectInitiationDecisionLogEntry[] => [
  {
    id: `decision-pip-${idea.id}-draft-created`,
    at: new Date(0).toISOString(),
    actor: 'AI PM',
    decision: 'draft_created',
    summary: `根据 ${idea.title} 的证据、假设和知识引用生成立项包草案。`,
    sourceRefs: uniqueStrings([
      traceability.opportunityId,
      idea.id,
      ...traceability.signalIds,
      ...traceability.evidenceRefs,
      ...traceability.hypothesisIds,
    ]),
  },
];

export function buildProjectInitiationPackage(
  idea: IdeaRecord,
  context: ProjectInitiationPackageBuildContext = {},
): ProjectInitiationPackage {
  const readiness = calculateReadinessScore(idea);
  const traceability = buildProjectTraceability(idea, context);
  const hypothesisLedger = buildProjectHypothesisLedger(idea, context.hypotheses);
  const evidenceGraph = buildProjectEvidenceGraph(idea, context, traceability);

  return {
    packageId: `pip-${idea.id}`,
    ideaId: idea.id,
    status: 'draft',
    projectType: idea.productType,
    summary: {
      title: idea.title,
      oneLiner: idea.summary,
      readinessScore: readiness.overall,
      recommendation: readiness.recommendation,
    },
    assumptions: idea.assumptions.map((assumption) => ({
      id: assumption.id,
      statement: assumption.label,
      status: assumption.status,
    })),
    risks: idea.risks.map((risk, index) => ({
      id: `${idea.id}-risk-${index + 1}`,
      description: risk,
    })),
    successMetrics: idea.successMetrics,
    knowledgeLinks: idea.knowledgeLinks.map((link) => ({
      id: link,
      usage: 'supports_problem_definition',
    })),
    traceability,
    hypothesisLedger,
    evidenceGraph,
    decisionLog: context.decisionLog ?? buildDefaultProjectDecisionLog(idea, traceability),
  };
}

const researchRecommendationByReadiness: Record<ReadinessScore['recommendation'], IdeaResearchRecommendation> = {
  'Ready for Project': 'proceed_to_project_package',
  'Run Experiment First': 'run_experiment_first',
  'Need More Research': 'needs_more_research',
  'Do Not Proceed': 'do_not_proceed',
};

const ideaStatusByResearchRecommendation: Record<IdeaResearchRecommendation, IdeaRecord['status']> = {
  proceed_to_project_package: 'Researched',
  run_experiment_first: 'Needs Experiment',
  needs_more_research: 'Researching',
  do_not_proceed: 'Rejected',
};

const researchRecommendationLabel: Record<IdeaResearchRecommendation, string> = {
  proceed_to_project_package: '证据、假设和知识引用已足够进入立项包。',
  run_experiment_first: '建议先运行受控实验，再提交立项审批。',
  needs_more_research: '需要继续补充关键证据和业务边界。',
  do_not_proceed: '当前证据不足或风险过高，不建议继续推进。',
};

export function buildIdeaResearchDossier(
  idea: IdeaRecord,
  diffs: CognitiveDiff[],
  knowledgeCandidates: KnowledgeCandidate[],
  now = new Date(0).toISOString(),
): IdeaResearchDossier {
  const readiness = calculateReadinessScore(idea);
  const projectPackage = buildProjectInitiationPackage(idea);
  const qualityGate = evaluateProjectQualityGate(idea);
  const recommendation = researchRecommendationByReadiness[readiness.recommendation];
  const matchingDiffs = diffs.filter((diff) => diff.channelId === idea.sourceChannelId);
  const matchingKnowledgeCandidates = knowledgeCandidates.filter(
    (candidate) =>
      candidate.sourceChannelId === idea.sourceChannelId ||
      candidate.id === `kc-${idea.id}` ||
      candidate.title === idea.title,
  );
  const researchQuestions = idea.assumptions
    .filter((assumption) => ['unverified', 'needs-experiment', 'contradicted'].includes(assumption.status))
    .map((assumption) => `需要验证：${assumption.label}`);

  const dossier: IdeaResearchDossier = {
    id: `ird-${idea.id}-${compactDate(now)}`,
    ideaId: idea.id,
    title: `${idea.title}调研论证`,
    status: 'ready_for_human_review',
    sourceChannelId: idea.sourceChannelId,
    targetProjectPackageId: projectPackage.packageId,
    generatedAt: now,
    internalSignals: [
      ...idea.evidence.map((evidence) => ({
        id: evidence.id,
        label: evidence.label,
        sourceType: 'idea_evidence' as const,
        strength: evidence.strength,
      })),
      ...matchingKnowledgeCandidates.map((candidate) => ({
        id: candidate.id,
        label: candidate.title,
        sourceType: 'knowledge_candidate' as const,
        strength: candidate.confidence,
      })),
    ],
    externalSignals: matchingDiffs.map((diff) => ({
      id: diff.id,
      label: diff.title,
      sourceType: 'cognitive_diff',
      strength: diff.confidence,
    })),
    keyFindings: [
      `准备度 ${readiness.overall}/100，系统建议：${readiness.recommendation}。`,
      `知识引用 ${idea.knowledgeLinks.length} 条，风险登记 ${idea.risks.length} 条，成功指标 ${idea.successMetrics.length} 个。`,
      matchingDiffs[0]?.suggestedAction ?? `继续围绕 ${idea.title} 补充真实业务证据。`,
    ],
    researchQuestions:
      researchQuestions.length > 0
        ? researchQuestions
        : [`哪些证据能进一步证明“${idea.title}”可规模化交付？`],
    suggestedExperiments: idea.successMetrics.map(
      (metric) => `围绕“${metric}”设计小范围试点，验证价值、数据可采集性和执行成本。`,
    ),
    feasibility: {
      score: readiness.overall,
      recommendation,
      rationale: researchRecommendationLabel[recommendation],
    },
    projectPackageIntent: {
      canCreateDraft: qualityGate.canCreateDraft,
      blockers: qualityGate.blockers,
      packageId: projectPackage.packageId,
    },
  };

  return {
    ...dossier,
    researchPlaybook: buildIdeaResearchPlaybookSnapshot(idea, dossier),
  };
}

export function completeIdeaResearchDossier(
  dossier: IdeaResearchDossier,
  idea: IdeaRecord,
  actor: string,
): IdeaResearchCompletionResult {
  const item: IdeaResearchDossier = {
    ...dossier,
    status: 'completed',
    completedAt: new Date(0).toISOString(),
  };
  const researchedIdea: IdeaRecord = {
    ...idea,
    status: ideaStatusByResearchRecommendation[dossier.feasibility.recommendation],
  };

  return {
    item,
    idea: researchedIdea,
    auditEvent: makeAuditEvent(
      'idea_research.completed',
      actor,
      dossier.id,
      'IdeaResearchDossier',
      `${actor}确认 AI 调研论证：${dossier.title}`,
    ),
  };
}

export function evaluateProjectQualityGate(
  idea: IdeaRecord,
  context: ProjectQualityGateContext = {},
): ProjectQualityGate {
  const hypothesisLedger = buildProjectHypothesisLedger(idea, context.hypotheses);
  const evidenceRefs = uniqueStrings([
    ...idea.evidence.map((evidence) => evidence.id),
    ...(context.evidenceGraph?.nodeRefs
      .filter((nodeRef) => nodeRef.startsWith('evidence:'))
      .map((nodeRef) => nodeRef.replace('evidence:', '')) ?? []),
  ]);
  const knowledgeConflictRefs = context.knowledgeConflictRefs ?? [];
  const checks = [
    { label: '标题和一句话定义', passed: idea.title.trim().length > 0 && idea.summary.trim().length > 0 },
    { label: '至少一条证据', passed: evidenceRefs.length > 0 },
    { label: '至少一个关键假设', passed: idea.assumptions.length > 0 },
    { label: '假设台账已生成', passed: hypothesisLedger.length > 0 },
    { label: '至少一个成功指标', passed: idea.successMetrics.length > 0 },
    { label: '至少一个风险登记', passed: idea.risks.length > 0 },
    { label: '至少一个知识库引用或知识缺口说明', passed: idea.knowledgeLinks.length > 0 },
    { label: '知识库冲突已清理', passed: knowledgeConflictRefs.length === 0 },
  ];
  const blockers = checks.filter((check) => !check.passed).map((check) => check.label);

  return {
    canCreateDraft: blockers.length === 0,
    blockers,
    knowledgeConflictRefs,
    checks,
  };
}

export function buildKnowledgeCandidates(ideaRecords: IdeaRecord[], diffs: CognitiveDiff[]): KnowledgeCandidate[] {
  const diffCandidates: KnowledgeCandidate[] = diffs.map((diff) => ({
    id: `kc-${diff.id}`,
    type: 'CognitiveDiff',
    title: diff.title,
    summary: diff.suggestedAction,
    sourceChannelId: diff.channelId,
    evidenceIds: [`${diff.id}-evidence-count-${diff.evidenceCount}`],
    confidence: diff.confidence,
    sensitivity: 'internal',
    reviewStatus: 'auto_synced_temporary',
    targetZone: '临时区',
  }));

  const ideaCandidates: KnowledgeCandidate[] = ideaRecords.map((idea) => {
    const readiness = calculateReadinessScore(idea);

    return {
      id: `kc-${idea.id}`,
      type: 'IdeaRecord',
      title: idea.title,
      summary: idea.summary,
      sourceChannelId: idea.sourceChannelId,
      evidenceIds: idea.evidence.map((evidence) => evidence.id),
      confidence: readiness.overall / 100,
      sensitivity: 'internal',
      reviewStatus: 'pending_human_review',
      targetZone: '候选区',
    };
  });

  return [...diffCandidates, ...ideaCandidates];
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
