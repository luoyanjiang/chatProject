import type {
  ProjectHandoffDocumentKind,
  ProjectHandoffPayload,
  ProjectManagementAdapterPayload,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorDefinition,
  ProjectManagementConnectorReadiness,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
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
