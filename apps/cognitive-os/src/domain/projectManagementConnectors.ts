import type {
  ProjectHandoffDocumentKind,
  ProjectHandoffPayload,
  ProjectManagementAdapterPayload,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorDefinition,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorJobStatus,
  ProjectManagementConnectorJobSummary,
  ProjectManagementConnectorReadiness,
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
  TransitionResult,
} from './types';

const targetSystemDisplayNames: Record<ProjectManagementTargetSystem, string> = {
  generic: '项目管理系统',
  plane: 'Plane',
  linear: 'Linear',
  jira: 'Jira',
  feishu: '飞书项目',
};

const targetStatusNames: Record<ProjectManagementTargetSystem, string> = {
  generic: 'todo',
  plane: 'Backlog',
  linear: 'Todo',
  jira: 'To Do',
  feishu: '待处理',
};

const connectorDefinitions: ProjectManagementConnectorDefinition[] = [
  {
    targetSystem: 'generic',
    displayName: targetSystemDisplayNames.generic,
    authMode: 'none',
    requiredSecrets: [],
    defaultEndpoint: '/connectors/generic/projects',
    supportsRetry: true,
    supportsDryRun: true,
    enabledByDefault: true,
    terminology: {
      project: 'Project',
      workItem: 'Task',
      document: 'Document',
    },
  },
  {
    targetSystem: 'plane',
    displayName: targetSystemDisplayNames.plane,
    authMode: 'api_token',
    requiredSecrets: ['PLANE_API_KEY', 'PLANE_WORKSPACE_SLUG', 'PLANE_PROJECT_ID'],
    defaultEndpoint: '/connectors/plane/projects',
    supportsRetry: true,
    supportsDryRun: true,
    enabledByDefault: true,
    terminology: {
      project: 'Project',
      workItem: 'Issue',
      document: 'Page',
    },
  },
  {
    targetSystem: 'linear',
    displayName: targetSystemDisplayNames.linear,
    authMode: 'api_token',
    requiredSecrets: ['LINEAR_API_KEY', 'LINEAR_TEAM_ID'],
    defaultEndpoint: '/connectors/linear/projects',
    supportsRetry: true,
    supportsDryRun: true,
    enabledByDefault: true,
    terminology: {
      project: 'Project',
      workItem: 'Issue',
      document: 'Project Document',
    },
  },
  {
    targetSystem: 'jira',
    displayName: targetSystemDisplayNames.jira,
    authMode: 'api_token',
    requiredSecrets: ['JIRA_BASE_URL', 'JIRA_DEPLOYMENT_KIND', 'JIRA_PROJECT_KEY', 'JIRA_EMAIL', 'JIRA_API_TOKEN'],
    defaultEndpoint: '/connectors/jira/projects',
    supportsRetry: true,
    supportsDryRun: true,
    enabledByDefault: true,
    terminology: {
      project: 'Project',
      workItem: 'Issue',
      document: 'Issue Description',
      page: 'Confluence Page',
      requirement: 'Story',
      design: 'Task',
    },
  },
  {
    targetSystem: 'feishu',
    displayName: targetSystemDisplayNames.feishu,
    authMode: 'oauth_app',
    requiredSecrets: ['FEISHU_APP_ID', 'FEISHU_APP_SECRET'],
    defaultEndpoint: '/connectors/feishu/projects',
    supportsRetry: true,
    supportsDryRun: true,
    enabledByDefault: true,
    terminology: {
      project: '项目',
      workItem: '任务',
      document: '文档',
    },
  },
];

export function listProjectManagementConnectorDefinitions() {
  return connectorDefinitions;
}

const jiraRequiredSecretsForConfig = (config?: ProjectManagementConnectorConfig) => {
  const deploymentKind = config?.jira?.deploymentKind ?? 'cloud';
  const authMode = config?.jira?.authMode ?? (deploymentKind === 'data_center' ? 'pat' : 'api_token');
  const required = ['JIRA_BASE_URL', 'JIRA_DEPLOYMENT_KIND', 'JIRA_PROJECT_KEY'];

  if (authMode === 'pat') {
    required.push('JIRA_PERSONAL_ACCESS_TOKEN');
  } else if (authMode === 'oauth_app') {
    required.push('JIRA_CLOUD_ID', 'JIRA_OAUTH_BEARER_TOKEN');
  } else {
    required.push('JIRA_EMAIL', 'JIRA_API_TOKEN');
  }

  return required;
};

export function buildProjectManagementConnectorReadiness(
  definition: ProjectManagementConnectorDefinition,
  config?: ProjectManagementConnectorConfig,
): ProjectManagementConnectorReadiness {
  const enabled = config?.enabled ?? definition.enabledByDefault;
  const mode = config?.mode ?? 'mock';
  const configuredSecrets = new Set(config?.configuredSecrets ?? []);
  const requiredSecrets =
    definition.targetSystem === 'jira' ? jiraRequiredSecretsForConfig(config) : definition.requiredSecrets;
  const missingSecrets = requiredSecrets.filter((secret) => !configuredSecrets.has(secret));

  if (!enabled) {
    return {
      targetSystem: definition.targetSystem,
      displayName: definition.displayName,
      mode,
      status: 'disabled',
      canRunLive: false,
      canRunMock: false,
      missingSecrets,
      summary: `${definition.displayName} 连接器已停用`,
    };
  }

  if (mode === 'live' && missingSecrets.length === 0) {
    return {
      targetSystem: definition.targetSystem,
      displayName: definition.displayName,
      mode,
      status: 'ready',
      canRunLive: true,
      canRunMock: definition.supportsDryRun,
      missingSecrets,
      summary: `${definition.displayName} 可执行实时推送`,
    };
  }

  if (mode === 'mock') {
    return {
      targetSystem: definition.targetSystem,
      displayName: definition.displayName,
      mode,
      status: 'mock_only',
      canRunLive: false,
      canRunMock: definition.supportsDryRun,
      missingSecrets,
      summary: `${definition.displayName} 当前仅允许模拟运行`,
    };
  }

  return {
    targetSystem: definition.targetSystem,
    displayName: definition.displayName,
    mode,
    status: 'not_configured',
    canRunLive: false,
    canRunMock: definition.supportsDryRun,
    missingSecrets,
    summary: `${definition.displayName} 缺少必需凭证：${missingSecrets.join('、')}`,
  };
}

const adapterFieldsByTarget = (
  targetSystem: ProjectManagementTargetSystem,
  workItem: ProjectHandoffPayload['workItems'][number],
): Record<string, string | number | string[]> => {
  const commonFields = {
    ownerRole: workItem.ownerRole,
    workstream: workItem.parentWorkstreamName,
  };

  if (targetSystem === 'linear') {
    return {
      ...commonFields,
      team: 'AI 原生组织',
      priority: 'Medium',
    };
  }

  if (targetSystem === 'plane') {
    return {
      ...commonFields,
      issueType: 'Issue',
      state: 'Backlog',
    };
  }

  if (targetSystem === 'jira') {
    return {
      ...commonFields,
      issueType: 'Task',
      statusCategory: 'To Do',
    };
  }

  if (targetSystem === 'feishu') {
    return {
      ...commonFields,
      workItemType: '任务',
      node: workItem.parentWorkstreamName,
    };
  }

  return commonFields;
};

const adapterDocumentKindByTarget = (
  targetSystem: ProjectManagementTargetSystem,
  documentKind: ProjectHandoffDocumentKind,
) => {
  if (targetSystem === 'linear' && documentKind === 'project_page') {
    return 'Linear Project Document';
  }

  if (targetSystem === 'linear') {
    return documentKind === 'requirement_doc' ? 'Linear Requirement Document' : 'Linear Design Document';
  }

  if (targetSystem === 'plane') {
    return 'Plane Page';
  }

  if (targetSystem === 'jira') {
    return 'Jira Page';
  }

  if (targetSystem === 'feishu') {
    return '飞书云文档';
  }

  return 'Document';
};

export function buildProjectManagementAdapterPayload(
  handoff: ProjectHandoffPayload,
  targetSystem: ProjectManagementTargetSystem,
): ProjectManagementAdapterPayload {
  const projectTraceability = handoff.documents[0]?.traceability;

  return {
    id: `adapter-${targetSystem}-${handoff.id}`,
    sourceHandoffId: handoff.id,
    targetSystem,
    displayName: targetSystemDisplayNames[targetSystem],
    status: handoff.status,
    project: {
      key: handoff.project.externalKey,
      name: handoff.project.title,
      description: handoff.project.summary,
      fields: {
        projectType: handoff.project.projectType,
        readinessScore: handoff.project.readinessScore,
        sourceSystem: handoff.sourceSystem,
        opportunityId: projectTraceability?.opportunityId ?? '',
        signalIds: projectTraceability?.signalIds ?? [],
        evidenceRefs: projectTraceability?.evidenceRefs ?? [],
        agentResearchArtifactIds: projectTraceability?.agentResearchArtifactIds ?? [],
        hypothesisIds: projectTraceability?.hypothesisIds ?? [],
        assumptionIds: projectTraceability?.assumptionIds ?? [],
        knowledgeRefs: projectTraceability?.knowledgeIds ?? [],
        ontologyRefs: projectTraceability?.ontologyRefs ?? [],
        knowledgeInteractionIds: projectTraceability?.knowledgeInteractionIds ?? [],
      },
    },
    items: handoff.workItems.map((workItem) => ({
      externalKey: workItem.externalKey,
      title: workItem.title,
      body: [
        workItem.description,
        '',
        '验收标准',
        ...workItem.acceptanceCriteria.map((criterion) => `- ${criterion}`),
      ].join('\n'),
      status: targetStatusNames[targetSystem],
      labels: workItem.labels,
      fields: adapterFieldsByTarget(targetSystem, workItem),
      traceability: workItem.traceability,
    })),
    stageGates: handoff.stageGates,
    documents: handoff.documents.map((document) => ({
      externalKey: document.externalKey,
      targetKind: adapterDocumentKindByTarget(targetSystem, document.kind),
      title: document.title,
      body: document.body,
      labels: document.labels,
      fields: {
        sourceSystem: handoff.sourceSystem,
        documentKind: document.kind,
        targetSystem,
      },
      traceability: document.traceability,
    })),
  };
}

export function buildProjectManagementConnectorRequest(
  adapterPayload: ProjectManagementAdapterPayload,
): ProjectManagementConnectorRequest {
  const idempotencyKey = [
    adapterPayload.targetSystem,
    adapterPayload.sourceHandoffId,
    adapterPayload.items.length,
    adapterPayload.stageGates.length,
  ].join(':');

  return {
    id: `connector-request-${adapterPayload.id}`,
    adapterPayloadId: adapterPayload.id,
    sourceHandoffId: adapterPayload.sourceHandoffId,
    targetSystem: adapterPayload.targetSystem,
    idempotencyKey,
    method: 'POST',
    endpoint: `/connectors/${adapterPayload.targetSystem}/projects`,
    attempt: 1,
    body: adapterPayload,
  };
}

const makeConnectorAuditEvent = (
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

export function submitProjectManagementConnectorRequest(
  request: ProjectManagementConnectorRequest,
  actor: string,
  options: { outcome?: 'success' | 'transient_error' } = {},
): TransitionResult<ProjectManagementConnectorReceipt> {
  const payloadReady = request.body.status === 'ready';
  const transientError = options.outcome === 'transient_error';
  const status: ProjectManagementConnectorReceipt['status'] = !payloadReady
    ? 'blocked'
    : transientError
      ? 'failed'
      : 'accepted';
  const receipt: ProjectManagementConnectorReceipt = {
    id: `receipt-${request.id}`,
    requestId: request.id,
    adapterPayloadId: request.adapterPayloadId,
    targetSystem: request.targetSystem,
    status,
    idempotencyKey: request.idempotencyKey,
    attempt: request.attempt,
    submittedAt: new Date(0).toISOString(),
    externalProjectId: status === 'accepted' ? `${request.targetSystem}-${request.body.project.key}` : undefined,
    externalItemIds:
      status === 'accepted'
        ? request.body.items.map((item, index) => ({
            externalKey: item.externalKey,
            externalId: `${request.targetSystem}-item-${index + 1}`,
          }))
        : [],
    externalDocumentIds:
      status === 'accepted'
        ? request.body.documents.map((document, index) => ({
            externalKey: document.externalKey,
            externalId: `${request.targetSystem}-doc-${index + 1}`,
          }))
        : [],
    errorCode: status === 'blocked' ? 'PAYLOAD_NOT_READY' : status === 'failed' ? 'CONNECTOR_TRANSIENT_ERROR' : undefined,
    errorMessage:
      status === 'blocked'
        ? '交接包尚未处于 ready 状态'
        : status === 'failed'
          ? '目标项目系统暂时不可用'
          : undefined,
    retryAfterSeconds: status === 'failed' ? 300 : undefined,
  };

  const action: TransitionResult<ProjectManagementConnectorReceipt>['auditEvent']['action'] =
    status === 'accepted' ? 'connector.accepted' : status === 'failed' ? 'connector.failed' : 'connector.blocked';

  return {
    item: receipt,
    auditEvent: makeConnectorAuditEvent(
      action,
      actor,
      receipt.id,
      'ProjectManagementConnectorReceipt',
      status === 'accepted'
        ? `${actor}通过连接器创建外部项目：${request.body.project.name}`
        : `${actor}推送外部项目失败：${receipt.errorMessage}`,
    ),
  };
}

export function buildProjectManagementConnectorJob(
  request: ProjectManagementConnectorRequest,
): ProjectManagementConnectorJob {
  return {
    id: `connector-job-${request.id}`,
    requestId: request.id,
    adapterPayloadId: request.adapterPayloadId,
    targetSystem: request.targetSystem,
    status: 'queued',
    attempt: request.attempt,
    maxAttempts: 3,
    idempotencyKey: request.idempotencyKey,
    queuedAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
    retryable: false,
  };
}

export function runProjectManagementConnectorJob(
  job: ProjectManagementConnectorJob,
  request: ProjectManagementConnectorRequest,
  actor: string,
  options: { outcome?: 'success' | 'transient_error'; connectorReadiness?: ProjectManagementConnectorReadiness } = {},
): TransitionResult<ProjectManagementConnectorJob> {
  if (options.connectorReadiness && !options.connectorReadiness.canRunLive) {
    const missingSecrets = options.connectorReadiness.missingSecrets.join('、') || '实时连接未启用';
    const receipt: ProjectManagementConnectorReceipt = {
      id: `receipt-${request.id}`,
      requestId: request.id,
      adapterPayloadId: request.adapterPayloadId,
      targetSystem: request.targetSystem,
      status: 'blocked',
      idempotencyKey: request.idempotencyKey,
      attempt: job.attempt,
      submittedAt: new Date(0).toISOString(),
      externalItemIds: [],
      externalDocumentIds: [],
      errorCode: 'CONNECTOR_NOT_CONFIGURED',
      errorMessage: `${options.connectorReadiness.displayName} 尚未配置实时推送：${missingSecrets}`,
    };
    const item: ProjectManagementConnectorJob = {
      ...job,
      status: 'blocked',
      updatedAt: new Date(0).toISOString(),
      retryable: false,
      receipt,
      lastErrorCode: receipt.errorCode,
      lastErrorMessage: receipt.errorMessage,
    };

    return {
      item,
      auditEvent: makeConnectorAuditEvent(
        'connector.job_failed',
        actor,
        job.id,
        'ProjectManagementConnectorJob',
        `${actor}尝试运行连接器作业但配置未就绪：${receipt.errorMessage}`,
      ),
    };
  }

  const result = submitProjectManagementConnectorRequest(
    {
      ...request,
      attempt: job.attempt,
    },
    actor,
    options,
  );
  const succeeded = result.item.status === 'accepted';
  const retryable = result.item.status === 'failed' && job.attempt < job.maxAttempts;
  const item: ProjectManagementConnectorJob = {
    ...job,
    status: succeeded ? 'succeeded' : result.item.status === 'blocked' ? 'blocked' : 'failed',
    updatedAt: new Date(0).toISOString(),
    nextRunAt: retryable ? new Date((result.item.retryAfterSeconds ?? 0) * 1000).toISOString() : undefined,
    retryable,
    receipt: result.item,
    lastErrorCode: result.item.errorCode,
    lastErrorMessage: result.item.errorMessage,
  };

  return {
    item,
    auditEvent: makeConnectorAuditEvent(
      succeeded ? 'connector.job_succeeded' : 'connector.job_failed',
      actor,
      job.id,
      'ProjectManagementConnectorJob',
      succeeded
        ? `${actor}完成连接器作业：${request.body.project.name}`
        : `${actor}运行连接器作业失败：${result.item.errorMessage ?? '未知错误'}`,
    ),
  };
}

export function retryProjectManagementConnectorJob(
  job: ProjectManagementConnectorJob,
  actor: string,
  options: { now?: string; reason?: string } = {},
): TransitionResult<ProjectManagementConnectorJob> {
  if (job.status === 'dead_letter' || job.status === 'blocked') {
    const now = options.now ?? new Date(0).toISOString();
    const item: ProjectManagementConnectorJob = {
      ...job,
      attempt: 1,
      blockedReason: undefined,
      claimedAt: undefined,
      claimedBy: undefined,
      deadLetteredAt: undefined,
      lastErrorCode: undefined,
      lastErrorMessage: undefined,
      leaseExpiresAt: undefined,
      nextRunAt: now,
      previousStatus: job.status,
      replayCount: (job.replayCount ?? 0) + 1,
      replayReason: options.reason ?? 'manual connector replay',
      replayedAt: now,
      replayedBy: actor,
      retryable: false,
      status: 'queued',
      updatedAt: now,
    };

    return {
      item,
      auditEvent: makeConnectorAuditEvent(
        'connector.job_replayed',
        actor,
        job.id,
        'ProjectManagementConnectorJob',
        `${actor}重放连接器作业：${options.reason ?? job.blockedReason?.message ?? job.lastErrorMessage ?? '人工重放'}`,
      ),
    };
  }

  const canRetry = job.retryable && job.attempt < job.maxAttempts;
  const item: ProjectManagementConnectorJob = {
    ...job,
    status: canRetry ? 'queued' : job.status,
    attempt: canRetry ? job.attempt + 1 : job.attempt,
    updatedAt: new Date(0).toISOString(),
    nextRunAt: canRetry ? undefined : job.nextRunAt,
    retryable: canRetry ? false : job.retryable,
  };

  return {
    item,
    auditEvent: makeConnectorAuditEvent(
      'connector.job_retried',
      actor,
      job.id,
      'ProjectManagementConnectorJob',
      canRetry
        ? `${actor}重新排队连接器作业，第 ${item.attempt} 次尝试`
        : `${actor}尝试重试连接器作业但当前不可重试`,
    ),
  };
}

export function summarizeProjectManagementConnectorJobs(
  jobs: ProjectManagementConnectorJob[],
): ProjectManagementConnectorJobSummary {
  const initial: ProjectManagementConnectorJobSummary = {
    total: jobs.length,
    queued: 0,
    running: 0,
    succeeded: 0,
    failed: 0,
    blocked: 0,
    deadLetter: 0,
    retryable: 0,
  };

  return jobs.reduce((summary, job) => {
    const nextRetryAt =
      job.nextRunAt && (!summary.nextRetryAt || job.nextRunAt < summary.nextRetryAt)
        ? job.nextRunAt
        : summary.nextRetryAt;

    return {
      ...summary,
      [job.status === 'dead_letter' ? 'deadLetter' : job.status]:
        summary[job.status === 'dead_letter' ? 'deadLetter' : job.status] + 1,
      retryable: summary.retryable + (job.retryable ? 1 : 0),
      nextRetryAt,
    };
  }, initial);
}

export function getProjectManagementConnectorJobsByStatus(
  jobs: ProjectManagementConnectorJob[],
  status?: ProjectManagementConnectorJobStatus,
) {
  if (!status) {
    return jobs;
  }

  return jobs.filter((job) => job.status === status);
}
