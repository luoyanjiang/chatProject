import type { EnterpriseRoleBinding } from '../domain/enterpriseAccess';
import type { ProjectManagementConnectorConfig, AuditEvent } from '../domain/types';

export interface AuditExportFilters {
  action?: AuditEvent['action'] | 'all';
  actor?: string;
  from?: string;
  targetType?: AuditEvent['targetType'] | 'all';
  to?: string;
}

export type RoleBindingStatus = NonNullable<EnterpriseRoleBinding['status']>;
export type JiraConnectorSettings = NonNullable<ProjectManagementConnectorConfig['jira']>;

const defaultJiraConnectorSettings: JiraConnectorSettings = {
  authMode: 'api_token',
  deploymentKind: 'cloud',
  fieldMap: {
    epicLink: '',
    epicName: '',
    labels: '',
    sourceId: 'customfield_12000',
    traceability: 'customfield_12001',
  },
  issueTypeMap: {
    epic: 'Epic',
    subtask: 'Sub-task',
    workItem: 'Task',
  },
  secretRefs: {
    apiToken: 'secret://jira/api-token',
    baseUrl: 'secret://jira/base-url',
    email: 'secret://jira/email',
    projectKey: 'secret://jira/project-key',
    webhookSecret: 'secret://jira/webhook-secret',
  },
};

const parseAuditExportDate = (value?: string) => {
  if (!value?.trim()) {
    return undefined;
  }

  const timestamp = Date.parse(value.trim());

  return Number.isFinite(timestamp) ? timestamp : undefined;
};

export const filterAuditEventsForExport = (events: AuditEvent[], filters: AuditExportFilters = {}) => {
  const actorFilter = filters.actor?.trim().toLowerCase();
  const from = parseAuditExportDate(filters.from);
  const to = parseAuditExportDate(filters.to);

  return events.filter((event) => {
    if (actorFilter && !event.actor.toLowerCase().includes(actorFilter)) {
      return false;
    }

    if (filters.action && filters.action !== 'all' && event.action !== filters.action) {
      return false;
    }

    if (filters.targetType && filters.targetType !== 'all' && event.targetType !== filters.targetType) {
      return false;
    }

    const createdAt = parseAuditExportDate(event.createdAt);
    if (createdAt === undefined) {
      return from === undefined && to === undefined;
    }

    if (from !== undefined && createdAt < from) {
      return false;
    }

    return !(to !== undefined && createdAt > to);
  });
};

export const buildJiraConnectorSettings = (config?: ProjectManagementConnectorConfig): JiraConnectorSettings => ({
  authMode: config?.jira?.authMode ?? defaultJiraConnectorSettings.authMode,
  deploymentKind: config?.jira?.deploymentKind ?? defaultJiraConnectorSettings.deploymentKind,
  fieldMap: {
    ...defaultJiraConnectorSettings.fieldMap,
    ...config?.jira?.fieldMap,
  },
  issueTypeMap: {
    ...defaultJiraConnectorSettings.issueTypeMap,
    ...config?.jira?.issueTypeMap,
  },
  secretRefs: {
    ...defaultJiraConnectorSettings.secretRefs,
    ...config?.jira?.secretRefs,
  },
});

export const configuredSecretsForJiraSettings = (settings: JiraConnectorSettings) => {
  const configuredSecrets = new Set<string>();
  if (settings.secretRefs.baseUrl) configuredSecrets.add('JIRA_BASE_URL');
  if (settings.deploymentKind) configuredSecrets.add('JIRA_DEPLOYMENT_KIND');
  if (settings.secretRefs.projectKey) configuredSecrets.add('JIRA_PROJECT_KEY');
  if (settings.authMode === 'pat' && settings.secretRefs.personalAccessToken) {
    configuredSecrets.add('JIRA_PERSONAL_ACCESS_TOKEN');
  }
  if (settings.authMode === 'oauth_app') {
    if (settings.secretRefs.cloudId) configuredSecrets.add('JIRA_CLOUD_ID');
    if (settings.secretRefs.bearerToken) configuredSecrets.add('JIRA_OAUTH_BEARER_TOKEN');
  }
  if (settings.authMode === 'api_token') {
    if (settings.secretRefs.email) configuredSecrets.add('JIRA_EMAIL');
    if (settings.secretRefs.apiToken) configuredSecrets.add('JIRA_API_TOKEN');
  }

  return [...configuredSecrets];
};
