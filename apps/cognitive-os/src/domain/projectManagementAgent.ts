import {
  resolveAgentModelRouteRuntime,
  type AgentModelProviderCatalogItem,
  type AgentModelRoute,
  type AgentModelRouteRuntime,
  type AgentModelServiceCredential,
} from './agentModelSettings';

export type ProjectManagementAgentTask =
  | 'brd_review'
  | 'priority_parameter_suggestion'
  | 'tracking_risk_review'
  | 'retrospective_synthesis';

export interface ProjectManagementAgentInput {
  actorId?: string;
  channelId?: string;
  context: {
    brdSummary?: string;
    discussionSummary?: string;
    evidenceSummary?: string;
    priorityModelSummary?: string;
    requirementSummary?: string;
    retrospectiveSummary?: string;
    riskSummary?: string;
  };
  projectId: string;
  projectOwner?: string;
  projectTitle: string;
  sourceRefs: string[];
  task: ProjectManagementAgentTask;
}

export interface ProjectManagementAgentPrompt {
  messages: Array<{
    content: string;
    role: 'system' | 'user';
  }>;
  sourceRefs: string[];
  task: ProjectManagementAgentTask;
}

export interface ProjectManagementAgentAudit {
  actorId?: string;
  channelId?: string;
  credentialRef?: string;
  maxOutputTokens?: number;
  model?: string;
  projectId: string;
  providerId?: string;
  routeId?: string;
  sourceRefs: string[];
  task: ProjectManagementAgentTask;
  timestamp: string;
}

export interface ProjectManagementAgentBlockedRun {
  audit: ProjectManagementAgentAudit;
  blocker: {
    code:
      | 'AGENT_MODEL_CREDENTIAL_NOT_CONFIGURED'
      | 'AGENT_MODEL_ROUTE_NOT_FOUND'
      | 'AGENT_MODEL_RUNTIME_NOT_RESOLVED';
    message: string;
  };
  prompt: ProjectManagementAgentPrompt;
  status: 'blocked';
}

export interface ProjectManagementAgentReadyRun {
  audit: ProjectManagementAgentAudit;
  prompt: ProjectManagementAgentPrompt;
  runtime: {
    baseUrl: string;
    credentialRef: string;
    model: string;
    providerDisplayName: string;
    providerId: string;
    routeId: string;
  };
  status: 'ready_to_call_model';
}

export interface ProjectManagementAgentCompletedRun extends Omit<ProjectManagementAgentReadyRun, 'status'> {
  output: {
    text: string;
  };
  status: 'completed';
}

export interface ProjectManagementAgentFailedRun extends Omit<ProjectManagementAgentReadyRun, 'status'> {
  error: {
    message: string;
  };
  status: 'failed';
}

export type ProjectManagementAgentRun =
  | ProjectManagementAgentBlockedRun
  | ProjectManagementAgentCompletedRun
  | ProjectManagementAgentFailedRun
  | ProjectManagementAgentReadyRun;

export interface ProjectManagementAgentRunRequest {
  credentials: AgentModelServiceCredential[];
  input: ProjectManagementAgentInput;
  now: string;
  providers: AgentModelProviderCatalogItem[];
  routes: AgentModelRoute[];
}

export type ProjectManagementAgentModelClient = (request: {
  prompt: ProjectManagementAgentPrompt;
  runtime: AgentModelRouteRuntime;
}) => Promise<{ text: string }> | { text: string };

const taskInstructionByTask: Record<ProjectManagementAgentTask, string> = {
  brd_review:
    '审查项目 BRD 的目标、证据、核心假设、策略、完成标准和风险，指出必须补齐的信息，并给出是否可发起评审的建议。',
  priority_parameter_suggestion:
    '基于项目事实给出优先级模型参数建议值，说明每个参数的证据、置信度和需要委员会人工调整的部分。',
  retrospective_synthesis:
    '把 BRD、项目讨论、需求执行、上线效果和风险处理整理成复盘初稿，列出复盘人、重点议题和需准备的数据。',
  tracking_risk_review:
    '审查项目需求进展、资源压力、Owner 风险描述、上线范围和沟通问题，生成下一步治理动作。',
};

const compactOptionalLine = (label: string, value: string | undefined) =>
  value?.trim() ? `${label}: ${value.trim()}` : undefined;

export const buildProjectManagementAgentPrompt = (
  input: ProjectManagementAgentInput,
): ProjectManagementAgentPrompt => {
  const userLines = [
    `项目: ${input.projectTitle}`,
    compactOptionalLine('项目 Owner', input.projectOwner),
    compactOptionalLine('项目频道', input.channelId),
    compactOptionalLine('BRD 摘要', input.context.brdSummary),
    compactOptionalLine('频道讨论摘要', input.context.discussionSummary),
    compactOptionalLine('证据摘要', input.context.evidenceSummary),
    compactOptionalLine('优先级模型上下文', input.context.priorityModelSummary),
    compactOptionalLine('需求执行摘要', input.context.requirementSummary),
    compactOptionalLine('风险摘要', input.context.riskSummary),
    compactOptionalLine('复盘摘要', input.context.retrospectiveSummary),
    `来源引用: ${input.sourceRefs.join(', ')}`,
    `任务: ${taskInstructionByTask[input.task]}`,
  ].filter((line): line is string => Boolean(line));

  return {
    messages: [
      {
        content:
          '你是 SignalHub 项目管理 Agent。你只能基于给定上下文和来源引用提出建议，不替委员会做最终决策；涉及写入、审批、优先级发布或外部系统动作时必须等待人类确认。',
        role: 'system',
      },
      {
        content: userLines.join('\n'),
        role: 'user',
      },
    ],
    sourceRefs: [...input.sourceRefs],
    task: input.task,
  };
};

const buildAudit = ({
  input,
  now,
  runtime,
}: {
  input: ProjectManagementAgentInput;
  now: string;
  runtime?: AgentModelRouteRuntime;
}): ProjectManagementAgentAudit => ({
  actorId: input.actorId,
  channelId: input.channelId,
  credentialRef: runtime?.credential.secretRef,
  maxOutputTokens: runtime?.route.policy.maxOutputTokens,
  model: runtime?.route.model,
  projectId: input.projectId,
  providerId: runtime?.provider.id,
  routeId: runtime?.route.id,
  sourceRefs: [...input.sourceRefs],
  task: input.task,
  timestamp: now,
});

const buildRuntimeSnapshot = (runtime: AgentModelRouteRuntime) => ({
  baseUrl: runtime.provider.defaultBaseUrl,
  credentialRef: runtime.credential.secretRef,
  model: runtime.route.model,
  providerDisplayName: runtime.provider.displayName,
  providerId: runtime.provider.id,
  routeId: runtime.route.id,
});

export const createProjectManagementAgentRun = ({
  credentials,
  input,
  now,
  providers,
  routes,
}: ProjectManagementAgentRunRequest): ProjectManagementAgentReadyRun | ProjectManagementAgentBlockedRun => {
  const prompt = buildProjectManagementAgentPrompt(input);

  let runtime: AgentModelRouteRuntime;
  try {
    runtime = resolveAgentModelRouteRuntime({
      credentials,
      providers,
      routes,
      workload: 'project_planning',
    });
  } catch (error) {
    return {
      audit: buildAudit({ input, now }),
      blocker: {
        code: error instanceof Error && error.message.includes('route') ? 'AGENT_MODEL_ROUTE_NOT_FOUND' : 'AGENT_MODEL_RUNTIME_NOT_RESOLVED',
        message: error instanceof Error ? error.message : 'Project management agent model runtime was not resolved.',
      },
      prompt,
      status: 'blocked',
    };
  }

  const audit = buildAudit({ input, now, runtime });
  if (runtime.credential.status !== 'configured') {
    return {
      audit,
      blocker: {
        code: 'AGENT_MODEL_CREDENTIAL_NOT_CONFIGURED',
        message: `Credential ${runtime.credential.secretRef} is ${runtime.credential.status}; configure it in the admin model settings before running the project management agent.`,
      },
      prompt,
      status: 'blocked',
    };
  }

  return {
    audit,
    prompt,
    runtime: buildRuntimeSnapshot(runtime),
    status: 'ready_to_call_model',
  };
};

export const runProjectManagementAgent = async ({
  modelClient,
  ...request
}: ProjectManagementAgentRunRequest & {
  modelClient?: ProjectManagementAgentModelClient;
}): Promise<ProjectManagementAgentRun> => {
  const run = createProjectManagementAgentRun(request);
  if (run.status === 'blocked' || !modelClient) {
    return run;
  }

  const runtime = resolveAgentModelRouteRuntime({
    credentials: request.credentials,
    providers: request.providers,
    routes: request.routes,
    workload: 'project_planning',
  });

  try {
    const output = await modelClient({
      prompt: run.prompt,
      runtime,
    });

    return {
      ...run,
      output,
      status: 'completed',
    };
  } catch (error) {
    return {
      ...run,
      error: {
        message: error instanceof Error ? error.message : 'Project management agent model call failed.',
      },
      status: 'failed',
    };
  }
};
