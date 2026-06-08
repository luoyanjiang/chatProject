import { riskRank } from './riskPriorityModel';
import type {
  AgentRoleTemplate,
  AgentRuntimeRun,
  AgentTrace,
  AgentTraceProjection,
  AgentTraceToolCall,
  ChannelMember,
} from './types';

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
