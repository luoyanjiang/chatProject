import type {
  ProjectManagementAdapterDocument,
  ProjectManagementAdapterItem,
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
} from '../../src/domain/types';
import type {
  ProjectManagementExternalItemStatus,
  ProjectManagementStatusCallback,
  ProjectManagementStatusCallbackStatus,
} from '../../src/domain/projectManagementStatusCallback';

export type JiraDeploymentKind = 'cloud' | 'data_center';
export type JiraProjectManagementAuthMode = 'api_token' | 'oauth_app' | 'pat';

export interface JiraProjectManagementAdapterConfig {
  deploymentKind?: JiraDeploymentKind;
  baseUrl?: string;
  baseUrlRef?: string;
  cloudId?: string;
  cloudIdRef?: string;
  authMode?: JiraProjectManagementAuthMode;
  email?: string;
  emailRef?: string;
  apiToken?: string;
  apiTokenRef?: string;
  personalAccessToken?: string;
  personalAccessTokenRef?: string;
  bearerToken?: string;
  bearerTokenRef?: string;
  projectKey?: string;
  projectKeyRef?: string;
  issueTypeMap?: {
    epic?: string;
    workItem?: string;
    subtask?: string;
  };
  fieldMap?: {
    epicName?: string;
    epicLink?: string;
    labels?: string;
    sourceId?: string;
    traceability?: string;
  };
  webhookSecret?: string;
  webhookSecretRef?: string;
  fetchFn?: typeof fetch;
  now?: () => string;
  resumeReceipt?: ProjectManagementConnectorReceipt;
}

export interface JiraProjectManagementAdapterValidation {
  targetSystem: 'jira';
  deploymentKind: JiraDeploymentKind;
  status: 'ready' | 'not_configured' | 'failed';
  checkedAt: string;
  validationUrl?: string;
  missingFields: string[];
  errorCode?: string;
  errorMessage?: string;
  repairActions: string[];
}

interface JiraIssueCreateResponse {
  id?: string;
  key?: string;
}

interface JiraSearchIssue {
  key?: string;
  fields?: Record<string, unknown>;
}

interface JiraSearchResponse {
  issues?: JiraSearchIssue[];
}

export interface JiraIssueWebhookMappingOptions {
  externalProjectId?: string;
  occurredAt?: string;
  payload: unknown;
  projectPackageId: string;
  sourceIdField?: string;
}

interface JiraCreatemetaIssueType {
  name?: string;
  fields?: Record<string, unknown>;
}

interface JiraCreatemetaProject {
  key?: string;
  issuetypes?: JiraCreatemetaIssueType[];
}

interface JiraCreatemetaResponse {
  projects?: JiraCreatemetaProject[];
}

export interface JiraProjectManagementStatusPollingOptions {
  config: JiraProjectManagementAdapterConfig;
  externalProjectId?: string;
  lastSyncAt: string;
  projectPackageId: string;
}

const defaultRetryAfterSeconds = 300;
const defaultIssueTypes = {
  epic: 'Epic',
  workItem: 'Task',
  subtask: 'Sub-task',
};

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');
const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const apiVersionForDeployment = (deploymentKind: JiraDeploymentKind) =>
  deploymentKind === 'cloud' ? '3' : '2';

const jiraApiBaseUrl = (config: JiraProjectManagementAdapterConfig) => {
  const deploymentKind = config.deploymentKind ?? 'cloud';

  if (deploymentKind === 'cloud' && config.authMode === 'oauth_app' && config.cloudId) {
    return `https://api.atlassian.com/ex/jira/${encodeURIComponent(config.cloudId)}/rest/api/3`;
  }

  return `${trimTrailingSlash(config.baseUrl!)}/rest/api/${apiVersionForDeployment(deploymentKind)}`;
};

const jiraCreatemetaUrl = (config: JiraProjectManagementAdapterConfig) =>
  `${jiraApiBaseUrl(config)}/issue/createmeta?projectKeys=${encodeURIComponent(
    config.projectKey!,
  )}&expand=projects.issuetypes.fields`;

const jiraSearchUrl = (config: JiraProjectManagementAdapterConfig, jql: string, fields: string[]) =>
  `${jiraApiBaseUrl(config)}/search?jql=${encodeURIComponent(jql)}&fields=${encodeURIComponent(fields.join(','))}`;

const missingJiraConfigFields = (config: JiraProjectManagementAdapterConfig) => {
  const missing: string[] = [];
  const deploymentKind = config.deploymentKind ?? 'cloud';
  const authMode = config.authMode ?? (deploymentKind === 'data_center' ? 'pat' : 'api_token');

  if (!config.baseUrl && !(deploymentKind === 'cloud' && authMode === 'oauth_app' && config.cloudId)) {
    missing.push('baseUrl');
  }
  if (!config.projectKey) missing.push('projectKey');
  if (!config.deploymentKind) missing.push('deploymentKind');
  if (!config.authMode) missing.push('authMode');

  if (authMode === 'api_token') {
    if (!config.email) missing.push('email');
    if (!config.apiToken) missing.push('apiToken');
  }

  if (authMode === 'pat' && !config.personalAccessToken) {
    missing.push('personalAccessToken');
  }

  if (authMode === 'oauth_app' && !config.bearerToken) {
    missing.push('bearerToken');
  }

  if (deploymentKind === 'cloud' && authMode === 'oauth_app' && !config.cloudId) {
    missing.push('cloudId');
  }

  return missing;
};

const missingConfigRepairActions = (missingFields: string[]) => [
  `在服务凭证中配置 ${missingFields.join(', ')} 后重新校验。`,
  '确认 deploymentKind/authMode 与 Jira Cloud 或 Data Center 部署方式匹配。',
];

const httpRepairActions = (status: number) => {
  if (status === 401 || status === 403) {
    return ['检查 Jira 凭证、API scope、项目权限和服务账号授权后重试。'];
  }

  if (status === 404) {
    return ['确认 Jira baseUrl/cloudId/projectKey 指向可访问项目后重试。'];
  }

  if (status === 429) {
    return ['尊重 Jira retry-after，降低校验频率后重试。'];
  }

  return ['确认 Jira 服务健康度和网络连通性后重新校验。'];
};

const createmetaRepairActions = (missingFields: string[]) => [
  `在 Jira 项目字段配置中确认 ${missingFields.join(', ')} 已对 Epic/Task 可见。`,
  '更新 Jira fieldMap 或 issueTypeMap 后重新运行 createmeta 校验。',
];

const createJiraHeaders = (config: JiraProjectManagementAdapterConfig, idempotencyKey?: string) => {
  const authMode = config.authMode ?? (config.deploymentKind === 'data_center' ? 'pat' : 'api_token');
  const headers: Record<string, string> = {
    accept: 'application/json',
    'content-type': 'application/json',
    ...(idempotencyKey ? { 'idempotency-key': idempotencyKey } : {}),
  };

  if (authMode === 'api_token' && config.email && config.apiToken) {
    headers.authorization = `Basic ${Buffer.from(`${config.email}:${config.apiToken}`).toString('base64')}`;
  }

  if (authMode === 'pat' && config.personalAccessToken) {
    headers.authorization = `Bearer ${config.personalAccessToken}`;
  }

  if (authMode === 'oauth_app' && config.bearerToken) {
    headers.authorization = `Bearer ${config.bearerToken}`;
  }

  return headers;
};

const readResponseJson = async <T>(response: Response): Promise<T | undefined> => {
  try {
    return (await response.json()) as T;
  } catch {
    return undefined;
  }
};

const collectConfiguredJiraFields = (config: JiraProjectManagementAdapterConfig) =>
  [
    config.fieldMap?.epicName,
    config.fieldMap?.epicLink,
    config.fieldMap?.labels,
    config.fieldMap?.sourceId,
    config.fieldMap?.traceability,
  ].filter((field): field is string => !!field);

const missingConfiguredFieldsFromCreatemeta = (
  config: JiraProjectManagementAdapterConfig,
  payload: JiraCreatemetaResponse | undefined,
) => {
  const configuredFields = collectConfiguredJiraFields(config);
  const issueTypes = payload?.projects?.flatMap((project) => project.issuetypes ?? []) ?? [];
  const fieldNames = new Set(issueTypes.flatMap((issueType) => Object.keys(issueType.fields ?? {})));

  if (configuredFields.length === 0 || fieldNames.size === 0) {
    return [];
  }

  return configuredFields.filter((field) => !fieldNames.has(field));
};

const extractJiraErrorMessage = async (response: Response) => {
  const payload = await readResponseJson<{
    errorMessages?: string[];
    errors?: Record<string, string>;
    message?: string;
  }>(response);

  return (
    payload?.message ??
    payload?.errorMessages?.join('; ') ??
    (payload?.errors ? Object.values(payload.errors).join('; ') : undefined) ??
    `Jira endpoint returned HTTP ${response.status}.`
  );
};

const classifyJiraFailure = async (
  request: ProjectManagementConnectorRequest,
  now: string,
  response: Response,
  partial: Partial<ProjectManagementConnectorReceipt> = {},
): Promise<ProjectManagementConnectorReceipt> => {
  const retryAfterHeader = response.headers.get('retry-after');
  const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : undefined;
  const status =
    response.status === 401 || response.status === 403 || response.status === 404 ? 'blocked' : 'failed';
  const errorCode =
    response.status === 400
      ? 'JIRA_FIELD_MAPPING_ERROR'
      : response.status === 401 || response.status === 403
        ? 'JIRA_AUTHORIZATION_BLOCKED'
        : response.status === 404
          ? 'JIRA_CONFIGURATION_NOT_FOUND'
          : response.status === 409
            ? 'JIRA_IDEMPOTENCY_CONFLICT'
            : response.status === 429
              ? 'JIRA_RATE_LIMITED'
              : 'JIRA_TRANSIENT_ERROR';

  return {
    id: `receipt-${request.id}`,
    requestId: request.id,
    adapterPayloadId: request.adapterPayloadId,
    targetSystem: 'jira',
    status,
    idempotencyKey: request.idempotencyKey,
    attempt: request.attempt,
    submittedAt: now,
    externalItemIds: [],
    externalDocumentIds: [],
    ...partial,
    errorCode,
    errorMessage: await extractJiraErrorMessage(response),
    retryAfterSeconds:
      status === 'failed' && (response.status === 429 || response.status >= 500)
        ? retryAfterSeconds || defaultRetryAfterSeconds
        : undefined,
  };
};

const createBaseReceipt = (
  request: ProjectManagementConnectorRequest,
  now: string,
): ProjectManagementConnectorReceipt => ({
  id: `receipt-${request.id}`,
  requestId: request.id,
  adapterPayloadId: request.adapterPayloadId,
  targetSystem: 'jira',
  status: 'accepted',
  idempotencyKey: request.idempotencyKey,
  attempt: request.attempt,
  submittedAt: now,
  externalItemIds: [],
  externalDocumentIds: [],
});

const toAdfParagraph = (text: string) => ({
  type: 'paragraph',
  content: text
    ? [
        {
          type: 'text',
          text,
        },
      ]
    : [],
});

const toAdfDescription = (sections: string[]) => ({
  type: 'doc',
  version: 1,
  content: sections.flatMap((section) => section.split('\n').map(toAdfParagraph)),
});

const toPlainDescription = (sections: string[]) => sections.join('\n\n');

const descriptionForDeployment = (config: JiraProjectManagementAdapterConfig, sections: string[]) =>
  config.deploymentKind === 'cloud' ? toAdfDescription(sections) : toPlainDescription(sections);

const documentSummarySections = (documents: ProjectManagementAdapterDocument[]) =>
  documents.flatMap((document) => [
    `文档：${document.title}`,
    document.body,
    `来源：${document.traceability.projectPackageId} / ${document.externalKey}`,
  ]);

const createEpicBody = (request: ProjectManagementConnectorRequest, config: JiraProjectManagementAdapterConfig) => {
  const issueType = config.issueTypeMap?.epic ?? defaultIssueTypes.epic;
  const fields: Record<string, unknown> = {
    project: { key: config.projectKey },
    issuetype: { name: issueType },
    summary: request.body.project.name,
    description: descriptionForDeployment(config, [
      request.body.project.description,
      '',
      'Cognitive OS traceability',
      JSON.stringify(request.body.project.fields, null, 2),
      '',
      ...documentSummarySections(request.body.documents),
    ]),
    labels: ['cognitive-os', request.body.project.key],
  };

  const epicNameField = config.fieldMap?.epicName;
  if (epicNameField) {
    fields[epicNameField] = request.body.project.name;
  }

  const sourceIdField = config.fieldMap?.sourceId;
  if (sourceIdField) {
    fields[sourceIdField] = request.sourceHandoffId;
  }

  const traceabilityField = config.fieldMap?.traceability;
  if (traceabilityField) {
    fields[traceabilityField] = JSON.stringify(request.body.project.fields);
  }

  return { fields };
};

const createWorkItemBody = (
  item: ProjectManagementAdapterItem,
  request: ProjectManagementConnectorRequest,
  config: JiraProjectManagementAdapterConfig,
  epicKey: string,
) => {
  const fields: Record<string, unknown> = {
    project: { key: config.projectKey },
    issuetype: { name: item.fields.issueType?.toString() || config.issueTypeMap?.workItem || defaultIssueTypes.workItem },
    summary: item.title,
    description: descriptionForDeployment(config, [
      item.body,
      '',
      'Cognitive OS traceability',
      JSON.stringify(item.traceability, null, 2),
    ]),
    labels: ['cognitive-os', request.body.project.key, ...item.labels],
    parent: { key: epicKey },
  };

  const epicLinkField = config.fieldMap?.epicLink;
  if (epicLinkField) {
    fields[epicLinkField] = epicKey;
    delete fields.parent;
  }

  const sourceIdField = config.fieldMap?.sourceId;
  if (sourceIdField) {
    fields[sourceIdField] = item.externalKey;
  }

  const traceabilityField = config.fieldMap?.traceability;
  if (traceabilityField) {
    fields[traceabilityField] = JSON.stringify(item.traceability);
  }

  return { fields };
};

const createDocumentReceipts = (
  documents: ProjectManagementAdapterDocument[],
  epicKey: string,
): ProjectManagementConnectorReceipt['externalDocumentIds'] =>
  documents.map((document) => ({
    externalKey: document.externalKey,
    externalId: `${epicKey}:description:${document.externalKey}`,
  }));

export async function validateJiraProjectManagementAdapterConfig(
  config: JiraProjectManagementAdapterConfig,
): Promise<JiraProjectManagementAdapterValidation> {
  const checkedAt = config.now?.() ?? new Date().toISOString();
  const deploymentKind = config.deploymentKind ?? 'cloud';
  const missingFields = missingJiraConfigFields(config);

  if (missingFields.length > 0) {
    return {
      targetSystem: 'jira',
      deploymentKind,
      status: 'not_configured',
      checkedAt,
      missingFields,
      errorCode: 'MISSING_JIRA_CONFIG',
      errorMessage: `Jira connector requires ${missingFields.join(', ')}.`,
      repairActions: missingConfigRepairActions(missingFields),
    };
  }

  const validationUrl = jiraCreatemetaUrl(config);

  try {
    const response = await (config.fetchFn ?? fetch)(validationUrl, {
      method: 'GET',
      headers: createJiraHeaders(config),
    });

    if (!response.ok) {
      return {
        targetSystem: 'jira',
        deploymentKind,
        status: 'failed',
        checkedAt,
        validationUrl,
        missingFields: [],
        errorCode: `JIRA_HTTP_${response.status}`,
        errorMessage: await extractJiraErrorMessage(response),
        repairActions: httpRepairActions(response.status),
      };
    }

    const payload = await readResponseJson<JiraCreatemetaResponse>(response);
    const missingCreatemetaFields = missingConfiguredFieldsFromCreatemeta(config, payload);

    if (missingCreatemetaFields.length > 0) {
      return {
        targetSystem: 'jira',
        deploymentKind,
        status: 'failed',
        checkedAt,
        validationUrl,
        missingFields: missingCreatemetaFields,
        errorCode: 'JIRA_FIELD_MAPPING_INVALID',
        errorMessage: `Jira createmeta is missing configured fields: ${missingCreatemetaFields.join(', ')}.`,
        repairActions: createmetaRepairActions(missingCreatemetaFields),
      };
    }

    return {
      targetSystem: 'jira',
      deploymentKind,
      status: 'ready',
      checkedAt,
      validationUrl,
      missingFields: [],
      repairActions: [],
    };
  } catch (error) {
    return {
      targetSystem: 'jira',
      deploymentKind,
      status: 'failed',
      checkedAt,
      validationUrl,
      missingFields: [],
      errorCode: 'JIRA_NETWORK_ERROR',
      errorMessage: error instanceof Error ? error.message : 'Jira endpoint is unreachable.',
      repairActions: ['确认 Jira 网络连通性、DNS、代理和 secret resolver 后重新校验。'],
    };
  }
}

export async function runJiraProjectManagementAdapter(
  request: ProjectManagementConnectorRequest,
  config: JiraProjectManagementAdapterConfig,
): Promise<ProjectManagementConnectorReceipt> {
  const now = config.now?.() ?? new Date().toISOString();
  const missingFields = missingJiraConfigFields(config);

  if (missingFields.length > 0) {
    return {
      ...createBaseReceipt(request, now),
      status: 'blocked',
      errorCode: 'MISSING_JIRA_CONFIG',
      errorMessage: `Jira connector requires ${missingFields.join(', ')}.`,
    };
  }

  const fetchFn = config.fetchFn ?? fetch;
  const issueUrl = `${jiraApiBaseUrl(config)}/issue`;
  const headers = createJiraHeaders(config, request.idempotencyKey);
  const partial: Partial<ProjectManagementConnectorReceipt> = {
    externalDocumentIds: config.resumeReceipt?.externalDocumentIds ?? [],
    externalItemIds: config.resumeReceipt?.externalItemIds ?? [],
    externalProjectId: config.resumeReceipt?.externalProjectId,
  };

  try {
    const validationResponse = await fetchFn(jiraCreatemetaUrl(config), {
      method: 'GET',
      headers,
    });

    if (!validationResponse.ok) {
      return classifyJiraFailure(request, now, validationResponse, partial);
    }

    const createmetaPayload = await readResponseJson<JiraCreatemetaResponse>(validationResponse);
    const missingCreatemetaFields = missingConfiguredFieldsFromCreatemeta(config, createmetaPayload);

    if (missingCreatemetaFields.length > 0) {
      return {
        ...createBaseReceipt(request, now),
        status: 'blocked',
        errorCode: 'JIRA_FIELD_MAPPING_INVALID',
        errorMessage: `Jira createmeta is missing configured fields: ${missingCreatemetaFields.join(', ')}.`,
      };
    }

    let epicKey = partial.externalProjectId;

    if (!epicKey) {
      const epicResponse = await fetchFn(issueUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(createEpicBody(request, config)),
      });

      if (!epicResponse.ok) {
        return classifyJiraFailure(request, now, epicResponse, partial);
      }

      const epicPayload = (await readResponseJson<JiraIssueCreateResponse>(epicResponse)) ?? {};
      epicKey = epicPayload.key ?? `${config.projectKey}-COGNITIVE-OS`;
      partial.externalProjectId = epicKey;
    }

    if ((partial.externalDocumentIds ?? []).length === 0) {
      partial.externalDocumentIds = createDocumentReceipts(request.body.documents, epicKey);
    }

    const externalItemIds: ProjectManagementConnectorReceipt['externalItemIds'] = partial.externalItemIds ?? [];
    const completedExternalItemKeys = new Set(externalItemIds.map((item) => item.externalKey));

    for (const item of request.body.items) {
      if (completedExternalItemKeys.has(item.externalKey)) {
        continue;
      }

      const response = await fetchFn(issueUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(createWorkItemBody(item, request, config, epicKey)),
      });

      if (!response.ok) {
        return classifyJiraFailure(request, now, response, {
          ...partial,
          externalItemIds,
        });
      }

      const payload = (await readResponseJson<JiraIssueCreateResponse>(response)) ?? {};
      externalItemIds.push({
        externalKey: item.externalKey,
        externalId: payload.key ?? `${epicKey}-${externalItemIds.length + 1}`,
      });
    }

    return {
      ...createBaseReceipt(request, now),
      externalProjectId: epicKey,
      externalItemIds,
      externalDocumentIds: partial.externalDocumentIds ?? [],
    };
  } catch (error) {
    return {
      ...createBaseReceipt(request, now),
      status: 'failed',
      errorCode: 'JIRA_TRANSIENT_ERROR',
      errorMessage: error instanceof Error ? error.message : 'Jira endpoint is unreachable.',
      retryAfterSeconds: defaultRetryAfterSeconds,
    };
  }
}

const projectStatusByJiraStatusCategory = (statusCategory: string): ProjectManagementStatusCallbackStatus => {
  if (statusCategory === 'Done') {
    return 'measuring';
  }

  if (statusCategory === 'In Progress') {
    return 'in_progress';
  }

  return 'created';
};

const itemStatusByJiraStatusCategory = (statusCategory: string): ProjectManagementExternalItemStatus => {
  if (statusCategory === 'Done') {
    return 'done';
  }

  if (statusCategory === 'In Progress') {
    return 'in_progress';
  }

  return 'todo';
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const getNestedString = (value: unknown, path: string[]) => {
  let current = value;

  for (const segment of path) {
    if (!current || typeof current !== 'object' || Array.isArray(current) || !(segment in current)) {
      return undefined;
    }

    current = (current as Record<string, unknown>)[segment];
  }

  return typeof current === 'string' ? current : undefined;
};

const getNestedNumber = (value: unknown, path: string[]) => {
  let current = value;

  for (const segment of path) {
    if (!isRecord(current) || !(segment in current)) {
      return undefined;
    }

    current = current[segment];
  }

  return typeof current === 'number' ? current : undefined;
};

const getJiraWebhookChangelogStatus = (payload: unknown) => {
  if (!isRecord(payload) || !isRecord(payload.changelog) || !Array.isArray(payload.changelog.items)) {
    return undefined;
  }

  const statusChange = payload.changelog.items.find((item) => {
    const toStatus = isRecord(item) ? item['toString'] : undefined;

    return isRecord(item) && item.field === 'status' && typeof toStatus === 'string';
  });

  return isRecord(statusChange) && typeof statusChange['toString'] === 'string'
    ? statusChange['toString']
    : undefined;
};

export function mapJiraIssueUpdateToProjectManagementStatusCallback({
  externalProjectId,
  issueKey,
  projectPackageId,
  statusCategory,
  targetSystem,
  updatedAt,
  workItemExternalKey,
}: {
  externalProjectId?: string;
  issueKey: string;
  projectPackageId: string;
  statusCategory: string;
  targetSystem: 'jira';
  updatedAt: string;
  workItemExternalKey: string;
}): ProjectManagementStatusCallback {
  return {
    id: `jira-status-${issueKey}-${compactTimestamp(updatedAt)}`,
    targetSystem,
    projectPackageId,
    externalProjectId,
    status: projectStatusByJiraStatusCategory(statusCategory),
    summary: `Jira issue ${issueKey} changed to ${statusCategory}.`,
    occurredAt: updatedAt,
    externalItemStatuses: [
      {
        externalKey: workItemExternalKey,
        externalId: issueKey,
        status: itemStatusByJiraStatusCategory(statusCategory),
      },
    ],
  };
}

export function mapJiraIssueWebhookToProjectManagementStatusCallback({
  externalProjectId,
  occurredAt,
  payload,
  projectPackageId,
  sourceIdField,
}: JiraIssueWebhookMappingOptions): ProjectManagementStatusCallback | undefined {
  const issueKey = getNestedString(payload, ['issue', 'key']);
  const issueFields = isRecord(payload) && isRecord(payload.issue) ? payload.issue.fields : undefined;

  if (!issueKey || !isRecord(issueFields)) {
    return undefined;
  }

  const statusCategory =
    getNestedString(issueFields.status, ['statusCategory', 'name']) ??
    getNestedString(issueFields.status, ['name']) ??
    getJiraWebhookChangelogStatus(payload) ??
    'To Do';
  const timestamp = getNestedNumber(payload, ['timestamp']);
  const updatedAt =
    getNestedString(issueFields, ['updated']) ??
    (timestamp ? new Date(timestamp).toISOString() : undefined) ??
    occurredAt ??
    new Date(0).toISOString();
  const workItemExternalKey =
    sourceIdField && typeof issueFields[sourceIdField] === 'string' ? issueFields[sourceIdField] : issueKey;

  return mapJiraIssueUpdateToProjectManagementStatusCallback({
    externalProjectId,
    issueKey,
    projectPackageId,
    statusCategory,
    targetSystem: 'jira',
    updatedAt,
    workItemExternalKey,
  });
}

export async function pollJiraProjectManagementStatusCallbacks({
  config,
  externalProjectId,
  lastSyncAt,
  projectPackageId,
}: JiraProjectManagementStatusPollingOptions): Promise<ProjectManagementStatusCallback[]> {
  const sourceIdField = config.fieldMap?.sourceId;
  const fields = ['key', 'updated', 'status', ...(sourceIdField ? [sourceIdField] : [])];
  const jql = `project = ${config.projectKey} AND labels in ("cognitive-os") AND updated >= "${lastSyncAt}"`;
  const response = await (config.fetchFn ?? fetch)(jiraSearchUrl(config, jql, fields), {
    method: 'GET',
    headers: createJiraHeaders(config),
  });

  if (!response.ok) {
    throw new Error(await extractJiraErrorMessage(response));
  }

  const payload = (await readResponseJson<JiraSearchResponse>(response)) ?? {};

  return (payload.issues ?? [])
    .filter((issue): issue is JiraSearchIssue & { key: string; fields: Record<string, unknown> } =>
      typeof issue.key === 'string' && !!issue.fields && typeof issue.fields === 'object' && !Array.isArray(issue.fields),
    )
    .map((issue) => {
      const statusCategory =
        getNestedString(issue.fields.status, ['statusCategory', 'name']) ??
        getNestedString(issue.fields.status, ['name']) ??
        'To Do';
      const updatedAt = typeof issue.fields.updated === 'string' ? issue.fields.updated : new Date(0).toISOString();
      const workItemExternalKey =
        sourceIdField && typeof issue.fields[sourceIdField] === 'string'
          ? issue.fields[sourceIdField]
          : issue.key;

      return mapJiraIssueUpdateToProjectManagementStatusCallback({
        externalProjectId,
        issueKey: issue.key,
        projectPackageId,
        statusCategory,
        targetSystem: 'jira',
        updatedAt,
        workItemExternalKey,
      });
    });
}
