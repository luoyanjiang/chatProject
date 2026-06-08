import { useState, type FormEvent } from 'react';
import { GitBranch } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import { buildJiraConnectorSettings, type JiraConnectorSettings } from './settingsModel';
import type { JiraConnectorValidationResult, PlaneConnectorValidationResult } from '../domain/backendApi';
import type {
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorDefinition,
  ProjectManagementTargetSystem,
} from '../domain/types';

export function SettingsConnectorPanel({
  connectorConfigs,
  connectorDefinitions,
  jiraValidationResult,
  planeValidationResult,
  onUpdateJiraConnectorSettings,
  onValidateJiraConnector,
  onValidatePlaneConnector,
}: {
  connectorConfigs: Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>;
  connectorDefinitions: ProjectManagementConnectorDefinition[];
  jiraValidationResult?: JiraConnectorValidationResult;
  planeValidationResult?: PlaneConnectorValidationResult;
  onUpdateJiraConnectorSettings: (settings: JiraConnectorSettings) => void;
  onValidateJiraConnector: () => void;
  onValidatePlaneConnector: () => void;
}) {
  const enabledConnectors = connectorDefinitions.filter(
    (definition) => connectorConfigs[definition.targetSystem]?.enabled,
  );
  const initialJiraSettings = buildJiraConnectorSettings(connectorConfigs.jira);
  const [jiraDeploymentKind, setJiraDeploymentKind] =
    useState<JiraConnectorSettings['deploymentKind']>(initialJiraSettings.deploymentKind);
  const [jiraAuthMode, setJiraAuthMode] = useState<JiraConnectorSettings['authMode']>(initialJiraSettings.authMode);
  const [jiraBaseUrlSecretRef, setJiraBaseUrlSecretRef] = useState(initialJiraSettings.secretRefs.baseUrl ?? '');
  const [jiraProjectKeySecretRef, setJiraProjectKeySecretRef] =
    useState(initialJiraSettings.secretRefs.projectKey ?? '');
  const [jiraEmailSecretRef, setJiraEmailSecretRef] = useState(initialJiraSettings.secretRefs.email ?? '');
  const [jiraApiTokenSecretRef, setJiraApiTokenSecretRef] =
    useState(initialJiraSettings.secretRefs.apiToken ?? '');
  const [jiraPatSecretRef, setJiraPatSecretRef] =
    useState(initialJiraSettings.secretRefs.personalAccessToken ?? '');
  const [jiraBearerTokenSecretRef, setJiraBearerTokenSecretRef] =
    useState(initialJiraSettings.secretRefs.bearerToken ?? '');
  const [jiraCloudIdSecretRef, setJiraCloudIdSecretRef] = useState(initialJiraSettings.secretRefs.cloudId ?? '');
  const [jiraWebhookSecretRef, setJiraWebhookSecretRef] =
    useState(initialJiraSettings.secretRefs.webhookSecret ?? '');
  const [jiraEpicIssueType, setJiraEpicIssueType] = useState(initialJiraSettings.issueTypeMap.epic);
  const [jiraWorkItemIssueType, setJiraWorkItemIssueType] = useState(initialJiraSettings.issueTypeMap.workItem);
  const [jiraSubtaskIssueType, setJiraSubtaskIssueType] = useState(initialJiraSettings.issueTypeMap.subtask);
  const [jiraEpicNameField, setJiraEpicNameField] = useState(initialJiraSettings.fieldMap.epicName ?? '');
  const [jiraEpicLinkField, setJiraEpicLinkField] = useState(initialJiraSettings.fieldMap.epicLink ?? '');
  const [jiraSourceIdField, setJiraSourceIdField] = useState(initialJiraSettings.fieldMap.sourceId ?? '');
  const [jiraTraceabilityField, setJiraTraceabilityField] = useState(initialJiraSettings.fieldMap.traceability ?? '');

  const submitJiraConnection = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const currentSettings = buildJiraConnectorSettings(connectorConfigs.jira);

    onUpdateJiraConnectorSettings({
      ...currentSettings,
      authMode: jiraAuthMode,
      deploymentKind: jiraDeploymentKind,
      secretRefs: {
        ...currentSettings.secretRefs,
        apiToken: jiraApiTokenSecretRef.trim(),
        baseUrl: jiraBaseUrlSecretRef.trim(),
        bearerToken: jiraBearerTokenSecretRef.trim(),
        cloudId: jiraCloudIdSecretRef.trim(),
        email: jiraEmailSecretRef.trim(),
        personalAccessToken: jiraPatSecretRef.trim(),
        projectKey: jiraProjectKeySecretRef.trim(),
        webhookSecret: jiraWebhookSecretRef.trim(),
      },
    });
  };

  const submitJiraMapping = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const currentSettings = buildJiraConnectorSettings(connectorConfigs.jira);

    onUpdateJiraConnectorSettings({
      ...currentSettings,
      fieldMap: {
        ...currentSettings.fieldMap,
        epicLink: jiraEpicLinkField.trim(),
        epicName: jiraEpicNameField.trim(),
        sourceId: jiraSourceIdField.trim(),
        traceability: jiraTraceabilityField.trim(),
      },
      issueTypeMap: {
        epic: jiraEpicIssueType.trim() || currentSettings.issueTypeMap.epic,
        subtask: jiraSubtaskIssueType.trim() || currentSettings.issueTypeMap.subtask,
        workItem: jiraWorkItemIssueType.trim() || currentSettings.issueTypeMap.workItem,
      },
    });
  };

  return (
    <div className="panel">
      <PanelHeader icon={GitBranch} title="连接器配置" detail={`${enabledConnectors.length}/${connectorDefinitions.length} 已启用`} />
      <div className="connector-config-meta">
        {connectorDefinitions.map((definition) => {
          const config = connectorConfigs[definition.targetSystem];
          const jiraSettings = definition.targetSystem === 'jira' ? buildJiraConnectorSettings(config) : undefined;

          return (
            <article className="connector-config-card" key={definition.targetSystem}>
              <div>
                <strong>{definition.displayName}</strong>
                <span>
                  {config?.mode ?? 'mock'} · {config?.ownerRole ?? 'platform-admin'}
                </span>
                {definition.targetSystem === 'plane' && planeValidationResult && (
                  <small>
                    {planeValidationResult.status} ·{' '}
                    {planeValidationResult.errorMessage ??
                      planeValidationResult.validationUrl ??
                      planeValidationResult.checkedAt}
                  </small>
                )}
                {definition.targetSystem === 'jira' && (
                  <small>secret://jira/base-url · secret://jira/project-key · secret://jira/api-token</small>
                )}
                {definition.targetSystem === 'jira' && jiraValidationResult && (
                  <small>
                    · 校验 {jiraValidationResult.status} ·{' '}
                    {jiraValidationResult.errorMessage ??
                      jiraValidationResult.validationUrl ??
                      jiraValidationResult.checkedAt}
                  </small>
                )}
                {definition.targetSystem === 'jira' &&
                  jiraValidationResult &&
                  (jiraValidationResult.repairActions ?? []).length > 0 && (
                    <div className="connector-config-meta">
                      {(jiraValidationResult.repairActions ?? []).map((action) => (
                        <span key={action}>{action}</span>
                      ))}
                    </div>
                  )}
                {definition.targetSystem === 'jira' && jiraSettings && (
                  <>
                    <div className="connector-config-meta">
                      <span>{jiraSettings.deploymentKind} · {jiraSettings.authMode}</span>
                      <span>Base URL {jiraSettings.secretRefs.baseUrl || '未配置'}</span>
                      <span>Project Key {jiraSettings.secretRefs.projectKey || '未配置'}</span>
                      <span>PAT {jiraSettings.secretRefs.personalAccessToken || '未配置'}</span>
                      <span>
                        Issue Types {jiraSettings.issueTypeMap.epic} / {jiraSettings.issueTypeMap.workItem} /{' '}
                        {jiraSettings.issueTypeMap.subtask}
                      </span>
                      <span>Epic Name {jiraSettings.fieldMap.epicName || '未配置'}</span>
                      <span>Epic Link {jiraSettings.fieldMap.epicLink || '未配置'}</span>
                      <span>Source {jiraSettings.fieldMap.sourceId || '未配置'}</span>
                      <span>Trace {jiraSettings.fieldMap.traceability || '未配置'}</span>
                    </div>
                    <form className="connector-config-meta" onSubmit={submitJiraConnection}>
                      <label>
                        Jira 部署类型
                        <select
                          aria-label="Jira 部署类型"
                          onChange={(event) =>
                            setJiraDeploymentKind(event.target.value as JiraConnectorSettings['deploymentKind'])
                          }
                          value={jiraDeploymentKind}
                        >
                          <option value="cloud">cloud</option>
                          <option value="data_center">data_center</option>
                        </select>
                      </label>
                      <label>
                        Jira 认证方式
                        <select
                          aria-label="Jira 认证方式"
                          onChange={(event) => setJiraAuthMode(event.target.value as JiraConnectorSettings['authMode'])}
                          value={jiraAuthMode}
                        >
                          <option value="api_token">api_token</option>
                          <option value="oauth_app">oauth_app</option>
                          <option value="pat">pat</option>
                        </select>
                      </label>
                      <label>
                        Jira Base URL Secret
                        <input
                          aria-label="Jira Base URL Secret"
                          onChange={(event) => setJiraBaseUrlSecretRef(event.target.value)}
                          type="text"
                          value={jiraBaseUrlSecretRef}
                        />
                      </label>
                      <label>
                        Jira Project Key Secret
                        <input
                          aria-label="Jira Project Key Secret"
                          onChange={(event) => setJiraProjectKeySecretRef(event.target.value)}
                          type="text"
                          value={jiraProjectKeySecretRef}
                        />
                      </label>
                      <label>
                        Jira Email Secret
                        <input
                          aria-label="Jira Email Secret"
                          onChange={(event) => setJiraEmailSecretRef(event.target.value)}
                          type="text"
                          value={jiraEmailSecretRef}
                        />
                      </label>
                      <label>
                        Jira API Token Secret
                        <input
                          aria-label="Jira API Token Secret"
                          onChange={(event) => setJiraApiTokenSecretRef(event.target.value)}
                          type="text"
                          value={jiraApiTokenSecretRef}
                        />
                      </label>
                      <label>
                        Jira PAT Secret
                        <input
                          aria-label="Jira PAT Secret"
                          onChange={(event) => setJiraPatSecretRef(event.target.value)}
                          type="text"
                          value={jiraPatSecretRef}
                        />
                      </label>
                      <label>
                        Jira OAuth Token Secret
                        <input
                          aria-label="Jira OAuth Token Secret"
                          onChange={(event) => setJiraBearerTokenSecretRef(event.target.value)}
                          type="text"
                          value={jiraBearerTokenSecretRef}
                        />
                      </label>
                      <label>
                        Jira Cloud ID Secret
                        <input
                          aria-label="Jira Cloud ID Secret"
                          onChange={(event) => setJiraCloudIdSecretRef(event.target.value)}
                          type="text"
                          value={jiraCloudIdSecretRef}
                        />
                      </label>
                      <label>
                        Jira Webhook Secret
                        <input
                          aria-label="Jira Webhook Secret"
                          onChange={(event) => setJiraWebhookSecretRef(event.target.value)}
                          type="text"
                          value={jiraWebhookSecretRef}
                        />
                      </label>
                      <button className="secondary-action" type="submit">
                        保存 Jira 连接
                      </button>
                    </form>
                    <form className="connector-config-meta" onSubmit={submitJiraMapping}>
                      <label>
                        Jira Epic 类型
                        <input
                          aria-label="Jira Epic 类型"
                          onChange={(event) => setJiraEpicIssueType(event.target.value)}
                          type="text"
                          value={jiraEpicIssueType}
                        />
                      </label>
                      <label>
                        Jira Work Item 类型
                        <input
                          aria-label="Jira Work Item 类型"
                          onChange={(event) => setJiraWorkItemIssueType(event.target.value)}
                          type="text"
                          value={jiraWorkItemIssueType}
                        />
                      </label>
                      <label>
                        Jira Sub-task 类型
                        <input
                          aria-label="Jira Sub-task 类型"
                          onChange={(event) => setJiraSubtaskIssueType(event.target.value)}
                          type="text"
                          value={jiraSubtaskIssueType}
                        />
                      </label>
                      <label>
                        Jira Epic Name 字段
                        <input
                          aria-label="Jira Epic Name 字段"
                          onChange={(event) => setJiraEpicNameField(event.target.value)}
                          type="text"
                          value={jiraEpicNameField}
                        />
                      </label>
                      <label>
                        Jira Epic Link 字段
                        <input
                          aria-label="Jira Epic Link 字段"
                          onChange={(event) => setJiraEpicLinkField(event.target.value)}
                          type="text"
                          value={jiraEpicLinkField}
                        />
                      </label>
                      <label>
                        Jira Source 字段
                        <input
                          aria-label="Jira Source 字段"
                          onChange={(event) => setJiraSourceIdField(event.target.value)}
                          type="text"
                          value={jiraSourceIdField}
                        />
                      </label>
                      <label>
                        Jira Trace 字段
                        <input
                          aria-label="Jira Trace 字段"
                          onChange={(event) => setJiraTraceabilityField(event.target.value)}
                          type="text"
                          value={jiraTraceabilityField}
                        />
                      </label>
                      <button className="secondary-action" type="submit">
                        保存 Jira 映射
                      </button>
                    </form>
                  </>
                )}
              </div>
              <Badge tone={config?.enabled ? 'positive' : 'neutral'}>{config?.enabled ? 'enabled' : 'disabled'}</Badge>
              {definition.targetSystem === 'plane' && (
                <button className="secondary-action" onClick={onValidatePlaneConnector} type="button">
                  测试连接
                </button>
              )}
              {definition.targetSystem === 'jira' && (
                <button className="secondary-action" onClick={onValidateJiraConnector} type="button">
                  测试连接
                </button>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
