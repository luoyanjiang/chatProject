import { useMemo, useState, type FormEvent } from 'react';
import { Activity, ArrowRight, Bot, Cog, FileText, Gauge, GitBranch, ShieldCheck } from 'lucide-react';

import { Badge, PanelHeader, StructuredList } from './commonUi';
import {
  buildJiraConnectorSettings,
  filterAuditEventsForExport,
  type AuditExportFilters,
  type JiraConnectorSettings,
  type RoleBindingStatus,
} from './settingsModel';
import type {
  CognitiveOsApiContract,
  CognitiveOsApiMode,
  CognitiveOsBackendHealth,
  CognitiveOsBackendReadiness,
  JiraConnectorValidationResult,
  PlaneConnectorValidationResult,
} from '../domain/backendApi';
import {
  buildEnterpriseRolePermissionMatrix,
  type EnterprisePrincipalType,
  type EnterpriseRole,
  type EnterpriseRoleBinding,
  type EnterpriseScope,
} from '../domain/enterpriseAccess';
import {
  summarizeAgentModelProviderCatalog,
  type AgentModelDryRunResult,
  type AgentModelProviderCatalogItem,
  type AgentModelRoute,
  type AgentModelServiceCredential,
} from '../domain/agentModelSettings';
import type { UserChannelPreference } from '../domain/workspaceNavigation';
import type {
  AuditEvent,
  Channel,
  ChannelCanvas,
  ChannelList,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorDefinition,
  ProjectManagementTargetSystem,
} from '../domain/types';

const backendReadinessCheckLabels: Record<string, string> = {
  enterprise_rbac: '企业 RBAC',
  generic_project_management_connector: 'Generic 项目管理',
  jira_project_management_connector: 'Jira 项目管理',
  plane_project_management_connector: 'Plane 项目管理',
  resource_repository: '资源仓库',
  workspace_store: 'Workspace Store',
};

const enterpriseRoleDisplayNames: Record<EnterpriseRole, string> = {
  ai_operator: 'AI 操作员',
  auditor: '审计员',
  channel_admin: '频道管理员',
  channel_member: '频道成员',
  compliance_admin: '合规管理员',
  external_service: '外部服务账号',
  idea_owner: 'Idea Owner',
  integration_admin: '集成管理员',
  project_owner: '项目 Owner',
  tenant_owner: '租户 Owner',
  workspace_admin: '工作区管理员',
};

export function SettingsView({
  apiMode,
  auditEvents,
  auditExportStatus,
  backendApiContract,
  backendHealth,
  backendReadiness,
  agentModelDryRunResults,
  agentModelProviders,
  agentModelRoutes,
  channelCanvases,
  channelLists,
  channels,
  connectorConfigs,
  connectorDefinitions,
  jiraValidationResult,
  planeValidationResult,
  roleBindings,
  serviceCredentials,
  userChannelPreferences,
  onAddExternalScannerRoleBinding,
  onAgentModelRouteChange,
  onAgentModelRouteDryRun,
  onAuditExport,
  onCreateRoleBinding,
  onDeleteRoleBinding,
  onOpenOperations,
  onToggleRoleBindingStatus,
  onUpdateJiraConnectorSettings,
  onValidateJiraConnector,
  onValidatePlaneConnector,
}: {
  apiMode: CognitiveOsApiMode;
  auditEvents: AuditEvent[];
  auditExportStatus?: string;
  backendApiContract?: CognitiveOsApiContract;
  backendHealth?: CognitiveOsBackendHealth;
  backendReadiness?: CognitiveOsBackendReadiness;
  agentModelDryRunResults: Record<string, AgentModelDryRunResult>;
  agentModelProviders: AgentModelProviderCatalogItem[];
  agentModelRoutes: AgentModelRoute[];
  channelCanvases: ChannelCanvas[];
  channelLists: ChannelList[];
  channels: Channel[];
  connectorConfigs: Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>;
  connectorDefinitions: ProjectManagementConnectorDefinition[];
  jiraValidationResult?: JiraConnectorValidationResult;
  planeValidationResult?: PlaneConnectorValidationResult;
  roleBindings: EnterpriseRoleBinding[];
  serviceCredentials: AgentModelServiceCredential[];
  userChannelPreferences: Record<string, UserChannelPreference>;
  onAddExternalScannerRoleBinding: () => void;
  onAgentModelRouteChange: (route: AgentModelRoute) => void;
  onAgentModelRouteDryRun: (routeId: string) => void;
  onAuditExport: (filters?: AuditExportFilters) => void;
  onCreateRoleBinding: (binding: EnterpriseRoleBinding) => void;
  onDeleteRoleBinding: (bindingId: string) => void;
  onOpenOperations: () => void;
  onToggleRoleBindingStatus: (bindingId: string, status: RoleBindingStatus) => void;
  onUpdateJiraConnectorSettings: (settings: JiraConnectorSettings) => void;
  onValidateJiraConnector: () => void;
  onValidatePlaneConnector: () => void;
}) {
  const enabledConnectors = connectorDefinitions.filter(
    (definition) => connectorConfigs[definition.targetSystem]?.enabled,
  );
  const externalCollaborationChannels = channels.filter((channel) => channel.visibility === 'external');
  const documentChannelScopeCount = new Set(channelCanvases.map((canvas) => canvas.channelId)).size;
  const listChannelScopeCount = new Set(channelLists.map((list) => list.channelId)).size;
  const joinedChannels = channels.filter((channel) => userChannelPreferences[channel.id]?.isJoined);
  const followedChannels = channels.filter((channel) => userChannelPreferences[channel.id]?.isFollowed);
  const agentModelProviderSummary = useMemo(
    () => summarizeAgentModelProviderCatalog(agentModelProviders),
    [agentModelProviders],
  );
  const enterprisePermissionMatrix = useMemo(() => buildEnterpriseRolePermissionMatrix(), []);
  const [auditActorFilter, setAuditActorFilter] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState<AuditEvent['action'] | 'all'>('all');
  const [auditTargetTypeFilter, setAuditTargetTypeFilter] = useState<AuditEvent['targetType'] | 'all'>('all');
  const [auditFromFilter, setAuditFromFilter] = useState('');
  const [auditToFilter, setAuditToFilter] = useState('');
  const [rolePrincipalId, setRolePrincipalId] = useState('');
  const [rolePrincipalType, setRolePrincipalType] = useState<EnterprisePrincipalType>('service_account');
  const [roleValue, setRoleValue] = useState<EnterpriseRole>('integration_admin');
  const [roleScopeType, setRoleScopeType] = useState<EnterpriseScope['type']>('workspace');
  const [roleScopeId, setRoleScopeId] = useState(apiMode.workspaceId);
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
  const agentModelProviderById = new Map(agentModelProviders.map((provider) => [provider.id, provider]));
  const agentModelCredentialByProviderId = new Map(serviceCredentials.map((credential) => [credential.providerId, credential]));
  const auditActionOptions = Array.from(new Set(auditEvents.map((event) => event.action))).sort();
  const auditTargetTypeOptions = Array.from(new Set(auditEvents.map((event) => event.targetType))).sort();
  const filteredAuditEvents = filterAuditEventsForExport(auditEvents, {
    action: auditActionFilter,
    actor: auditActorFilter,
    from: auditFromFilter,
    targetType: auditTargetTypeFilter,
    to: auditToFilter,
  });
  const roleOptions = enterprisePermissionMatrix.map((entry) => entry.role);
  const principalTypeOptions: EnterprisePrincipalType[] = ['user', 'group', 'service_account', 'ai_principal'];
  const scopeTypeOptions: EnterpriseScope['type'][] = ['tenant', 'workspace', 'channel', 'idea', 'project_package', 'connector'];
  const backendReadyCheckCount =
    backendReadiness?.checks.filter((check) => check.status === 'ready' || check.status === 'configured').length ?? 0;
  const updateAgentModelRoute = (route: AgentModelRoute, providerId: string) => {
    const provider = agentModelProviderById.get(providerId);
    const credential = agentModelCredentialByProviderId.get(providerId);

    onAgentModelRouteChange({
      ...route,
      credentialRef: credential?.secretRef ?? provider?.credentialHint ?? route.credentialRef,
      model: provider?.defaultModels[0] ?? route.model,
      providerId,
    });
  };
  const updateAgentModelRouteModel = (route: AgentModelRoute, model: string) => {
    onAgentModelRouteChange({
      ...route,
      model,
    });
  };
  const submitRoleBinding = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const principalId = rolePrincipalId.trim();
    const scopeId = roleScopeId.trim();
    if (!principalId || !scopeId) {
      return;
    }

    const id = `rb-${principalId}-${roleValue}-${roleScopeType}-${scopeId}`.replace(/[^a-zA-Z0-9_-]/g, '-');
    onCreateRoleBinding({
      id,
      principalId,
      principalType: rolePrincipalType,
      role: roleValue,
      scope: {
        id: scopeId,
        type: roleScopeType,
      },
      status: 'active',
      tenantId: 'tenant-acme',
      workspaceId: apiMode.workspaceId,
    });
    setRolePrincipalId('');
    setRoleScopeId(apiMode.workspaceId);
    setRoleScopeType('workspace');
  };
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
    <section className="content-grid two-column">
      <div className="panel">
        <PanelHeader icon={Cog} title="系统设置" detail="全局配置，不继承频道对象选择" />
        <StructuredList
          items={[
            ['API 模式', apiMode.mode],
            ['Workspace', apiMode.workspaceId],
            ['后端地址', apiMode.mode === 'backend' ? apiMode.backendBaseUrl : 'localStorage mock'],
            ['频道数', `${channels.length} 个`],
            ['我的频道', `${joinedChannels.length} 个`],
            ['已关注', `${followedChannels.length} 个`],
          ]}
        />
      </div>

      <div className="panel">
        <PanelHeader icon={Gauge} title="后台运营" detail="管理员运行与观测入口" />
        <StructuredList
          items={[
            ['Worker', 'backend cycle'],
            ['Connector', 'job / retry / dead-letter'],
            ['Outbox', '批次执行与审计'],
          ]}
        />
        <div className="package-actions">
          <button className="secondary-action" onClick={onOpenOperations} type="button">
            打开后台运营
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <section className="panel" aria-label="共享权限摘要">
        <PanelHeader icon={ShieldCheck} title="共享权限摘要" detail="文档、Lists 与跨频道证据边界" />
        <div className="connector-config-meta">
          <span>{`外部协作频道 ${externalCollaborationChannels.length} 个`}</span>
          <span>{`文档共享 ${documentChannelScopeCount} 个频道内可见`}</span>
          <span>{`Lists 共享 ${listChannelScopeCount} 个频道内可见`}</span>
          <span>跨频道证据审批 需要来源频道和目标频道管理员确认</span>
        </div>
        <StructuredList
          items={[
            ['外部频道默认', 'external visibility / metadata-only AI memory'],
            ['文档权限', '继承频道成员可见范围'],
            ['Lists 权限', '继承频道成员可见范围'],
            ['跨频道证据', 'AI 可发现，推荐前双管理员确认'],
          ]}
        />
      </section>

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
                  <span>{config?.mode ?? 'mock'} · {config?.ownerRole ?? 'platform-admin'}</span>
                  {definition.targetSystem === 'plane' && planeValidationResult && (
                    <small>
                      {planeValidationResult.status} · {planeValidationResult.errorMessage ?? planeValidationResult.validationUrl ?? planeValidationResult.checkedAt}
                    </small>
                  )}
                  {definition.targetSystem === 'jira' && (
                    <small>
                      secret://jira/base-url · secret://jira/project-key · secret://jira/api-token
                    </small>
                  )}
                  {definition.targetSystem === 'jira' && jiraValidationResult && (
                    <small>
                      · 校验 {jiraValidationResult.status} · {jiraValidationResult.errorMessage ?? jiraValidationResult.validationUrl ?? jiraValidationResult.checkedAt}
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

      <div className="panel">
        <PanelHeader icon={Activity} title="后端运行边界" detail={apiMode.mode === 'backend' ? 'Backend connected' : 'Local prototype'} />
        <StructuredList
          items={[
            ['健康状态', apiMode.mode === 'backend' ? (backendHealth?.ok ? 'healthy' : '未确认') : 'localStorage mock'],
            ['服务', backendHealth?.service ?? (apiMode.mode === 'backend' ? '等待 /api/health' : '未启用后端')],
            ['就绪状态', apiMode.mode === 'backend' ? (backendReadiness?.ok ? 'ready' : '等待 /api/readiness') : 'localStorage mock'],
            [
              '就绪检查',
              backendReadiness ? `${backendReadyCheckCount}/${backendReadiness.checks.length} ready` : '0/0 ready',
            ],
            ['API Contract', backendApiContract?.schemaVersion ?? '未加载'],
            ['Endpoint Groups', backendApiContract ? `${backendApiContract.endpointGroups.length} 组` : '0 组'],
          ]}
        />
        {backendReadiness && (
          <div className="connector-config-meta">
            {backendReadiness.checks.map((check) => (
              <span key={check.name}>
                {backendReadinessCheckLabels[check.name] ?? check.name} · {check.status}
              </span>
            ))}
          </div>
        )}
        <div className="connector-config-meta">
          {(backendApiContract?.endpointGroups ?? []).map((group) => (
            <span key={group.group}>
              {group.group} · {group.endpoints.length}
            </span>
          ))}
        </div>
      </div>

      <div className="panel">
        <PanelHeader
          icon={FileText}
          title="审计导出"
          detail={apiMode.mode === 'backend' ? 'backend audit/export' : 'localStorage mock'}
        />
        <StructuredList
          items={[
            ['当前来源', apiMode.mode === 'backend' ? '后端审计表' : '本地快照'],
            ['事件数量', `${auditEvents.length} 条`],
            ['匹配事件', `${filteredAuditEvents.length} 条`],
            ['导出格式', 'cognitive-os.audit-export.v1 / JSON'],
          ]}
        />
        <div className="settings-control-grid">
          <label className="channel-create-field">
            <span>Actor</span>
            <input
              aria-label="审计 actor 筛选"
              onChange={(event) => setAuditActorFilter(event.target.value)}
              placeholder="例如：Jira / 合规管理员"
              value={auditActorFilter}
            />
          </label>
          <label className="channel-create-field">
            <span>Action</span>
            <select
              aria-label="审计 action 筛选"
              onChange={(event) => setAuditActionFilter(event.target.value as AuditEvent['action'] | 'all')}
              value={auditActionFilter}
            >
              <option value="all">全部 action</option>
              {auditActionOptions.map((action) => (
                <option key={action} value={action}>
                  {action}
                </option>
              ))}
            </select>
          </label>
          <label className="channel-create-field">
            <span>Target Type</span>
            <select
              aria-label="审计 targetType 筛选"
              onChange={(event) => setAuditTargetTypeFilter(event.target.value as AuditEvent['targetType'] | 'all')}
              value={auditTargetTypeFilter}
            >
              <option value="all">全部 targetType</option>
              {auditTargetTypeOptions.map((targetType) => (
                <option key={targetType} value={targetType}>
                  {targetType}
                </option>
              ))}
            </select>
          </label>
          <label className="channel-create-field">
            <span>From</span>
            <input
              aria-label="审计开始时间筛选"
              onChange={(event) => setAuditFromFilter(event.target.value)}
              placeholder="2026-05-25T00:00:00.000Z"
              value={auditFromFilter}
            />
          </label>
          <label className="channel-create-field">
            <span>To</span>
            <input
              aria-label="审计结束时间筛选"
              onChange={(event) => setAuditToFilter(event.target.value)}
              placeholder="2026-05-26T00:00:00.000Z"
              value={auditToFilter}
            />
          </label>
        </div>
        <div className="package-actions">
          <button
            className="secondary-action"
            onClick={() =>
              onAuditExport({
                action: auditActionFilter,
                actor: auditActorFilter,
                from: auditFromFilter,
                targetType: auditTargetTypeFilter,
                to: auditToFilter,
              })
            }
            type="button"
          >
            导出审计 JSON
          </button>
          {auditExportStatus && <Badge tone="positive">{auditExportStatus}</Badge>}
        </div>
      </div>

      <div className="panel">
        <PanelHeader icon={ShieldCheck} title="RBAC 角色绑定" detail={`${roleBindings.length} 条绑定`} />
        <form className="rbac-binding-form" onSubmit={submitRoleBinding}>
          <label className="channel-create-field">
            <span>主体 ID</span>
            <input
              aria-label="主体 ID"
              onChange={(event) => setRolePrincipalId(event.target.value)}
              placeholder="例如：svc-jira-sync"
              value={rolePrincipalId}
            />
          </label>
          <label className="channel-create-field">
            <span>主体类型</span>
            <select
              aria-label="主体类型"
              onChange={(event) => setRolePrincipalType(event.target.value as EnterprisePrincipalType)}
              value={rolePrincipalType}
            >
              {principalTypeOptions.map((principalType) => (
                <option key={principalType} value={principalType}>
                  {principalType}
                </option>
              ))}
            </select>
          </label>
          <label className="channel-create-field">
            <span>角色</span>
            <select
              aria-label="角色"
              onChange={(event) => setRoleValue(event.target.value as EnterpriseRole)}
              value={roleValue}
            >
              {roleOptions.map((role) => (
                <option key={role} value={role}>
                  {enterpriseRoleDisplayNames[role]}
                </option>
              ))}
            </select>
          </label>
          <label className="channel-create-field">
            <span>Scope 类型</span>
            <select
              aria-label="Scope 类型"
              onChange={(event) => setRoleScopeType(event.target.value as EnterpriseScope['type'])}
              value={roleScopeType}
            >
              {scopeTypeOptions.map((scopeType) => (
                <option key={scopeType} value={scopeType}>
                  {scopeType}
                </option>
              ))}
            </select>
          </label>
          <label className="channel-create-field">
            <span>Scope ID</span>
            <input
              aria-label="Scope ID"
              onChange={(event) => setRoleScopeId(event.target.value)}
              placeholder={apiMode.workspaceId}
              value={roleScopeId}
            />
          </label>
          <button className="primary-action" disabled={!rolePrincipalId.trim() || !roleScopeId.trim()} type="submit">
            创建角色绑定
          </button>
        </form>
        <div className="package-actions">
          <button className="secondary-action" onClick={onAddExternalScannerRoleBinding} type="button">
            新增服务账号绑定
          </button>
        </div>
        <div className="rbac-binding-list">
          {roleBindings.length === 0 && (
            <article className="artifact-row">
              <span>暂无角色绑定。生产环境应先配置 tenant_owner / workspace_admin。</span>
              <Badge tone="warn">empty</Badge>
            </article>
          )}
          {roleBindings.map((binding) => (
            <article className="artifact-row rbac-binding-row" key={binding.id}>
              <div>
                <strong>{binding.principalId}</strong>
                <span>
                  {binding.principalType} · {binding.scope.type}:{binding.scope.id}
                </span>
              </div>
              <div className="row-badges">
                <Badge tone={binding.role === 'external_service' ? 'positive' : 'neutral'}>{binding.role}</Badge>
                <Badge tone={(binding.status ?? 'active') === 'active' ? 'positive' : 'neutral'}>
                  {binding.status ?? 'active'}
                </Badge>
              </div>
              <div className="permission-chip-row" aria-label={`${binding.principalId} 绑定权限`}>
                {(binding.allowedActions ?? []).map((action) => (
                  <span className="allowed" key={action}>
                    {action}
                  </span>
                ))}
                {binding.allowedActions?.length ? null : <span>继承角色默认权限</span>}
              </div>
              <div className="package-actions">
                <button
                  aria-label={
                    (binding.status ?? 'active') === 'active'
                      ? `禁用 ${binding.principalId} 角色绑定`
                      : `恢复 ${binding.principalId} 角色绑定`
                  }
                  className="secondary-action"
                  onClick={() =>
                    onToggleRoleBindingStatus(binding.id, (binding.status ?? 'active') === 'active' ? 'disabled' : 'active')
                  }
                  type="button"
                >
                  {(binding.status ?? 'active') === 'active' ? '禁用' : '恢复'}
                </button>
                <button
                  aria-label={`删除 ${binding.principalId} 角色绑定`}
                  className="ghost-action"
                  onClick={() => onDeleteRoleBinding(binding.id)}
                  type="button"
                >
                  删除
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={Bot} title="AI Agent 模型配置" detail={`${agentModelProviderSummary.hostedCount} 个远程厂商 · ${agentModelProviderSummary.localCount} 个本地运行时`} />
        <div className="agent-model-summary">
          <span>OpenAI-compatible {agentModelProviderSummary.openAiCompatibleCount}</span>
          <span>密钥只保存 secret ref，不在前端明文保存</span>
          <span>敏感材料默认可切到本地模型</span>
        </div>
        <div className="agent-model-route-grid">
          {agentModelRoutes.map((route) => {
            const provider = agentModelProviderById.get(route.providerId) ?? agentModelProviders[0];
            const fallbackProvider = route.fallbackProviderId
              ? agentModelProviderById.get(route.fallbackProviderId)
              : undefined;
            const credential = agentModelCredentialByProviderId.get(route.providerId);
            const dryRun = agentModelDryRunResults[route.id];

            return (
              <article className="agent-model-route-card" key={route.agentWorkload}>
                <div className="agent-model-route-head">
                  <div>
                    <strong>{route.label}</strong>
                    <span>{route.agentWorkload}</span>
                  </div>
                  <Badge tone={provider.kind === 'local' ? 'accent' : 'positive'}>
                    {provider.kind === 'local' ? 'local' : 'hosted'}
                  </Badge>
                </div>
                <div className="agent-model-controls">
                  <label>
                    <span>模型厂商</span>
                    <select
                      aria-label={`${route.label}模型厂商`}
                      onChange={(event) => updateAgentModelRoute(route, event.target.value)}
                      value={route.providerId}
                    >
                      <optgroup label="远程托管">
                        {agentModelProviders
                          .filter((item) => item.kind === 'hosted')
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.displayName}
                            </option>
                          ))}
                      </optgroup>
                      <optgroup label="本地 / 开源运行时">
                        {agentModelProviders
                          .filter((item) => item.kind === 'local')
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.displayName}
                            </option>
                          ))}
                      </optgroup>
                    </select>
                  </label>
                  <label>
                    <span>默认模型</span>
                    <select
                      aria-label={`${route.label}默认模型`}
                      onChange={(event) => updateAgentModelRouteModel(route, event.target.value)}
                      value={route.model}
                    >
                      {provider.defaultModels.map((model) => (
                        <option key={model} value={model}>
                          {model}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <StructuredList
                  items={[
                    ['协议', provider.protocol],
                    ['Base URL', provider.defaultBaseUrl],
                    ['Credential', credential?.secretRef ?? route.credentialRef],
                    ['Credential 状态', credential?.status ?? 'missing'],
                    ['Fallback', fallbackProvider ? `${fallbackProvider.displayName} · ${route.fallbackModel}` : '无，保留本地私有'],
                    ['敏感审批', route.policy.requiresApprovalForSensitiveData ? '需要审批' : '本地私有免外发'],
                    ['外发数据', route.policy.allowExternalData ? '允许，遵守权限与审批' : '禁止外发'],
                    ['最近测试', dryRun ? `${dryRun.status} · ${dryRun.checkedAt}` : '未测试'],
                  ]}
                />
                <p className="agent-model-note">{provider.deploymentNote}</p>
                {dryRun?.errorMessage && <p className="notice-text">{dryRun.errorMessage}</p>}
                <div className="package-actions">
                  <button className="secondary-action" onClick={() => onAgentModelRouteDryRun(route.id)} type="button">
                    测试路由
                  </button>
                  {dryRun && <Badge tone={dryRun.status === 'ready' ? 'positive' : dryRun.status === 'failed' ? 'warn' : 'neutral'}>{dryRun.status}</Badge>}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={ShieldCheck} title="治理边界" detail="频道内授权优先，全局只管理默认规则" />
        <div className="settings-grid">
          <article>
            <strong>频道管理员</strong>
            <span>负责拉人、AI 角色、知识推荐确认和高风险动作审批。</span>
          </article>
          <article>
            <strong>AI 默认身份</strong>
            <span>进入频道时默认是专家同事；可由管理员指定为调研员、观察员或执行代理。</span>
          </article>
          <article>
            <strong>跨频道引用</strong>
            <span>允许 AI 发现关联，但推荐内容必须符合权限并经过当前频道管理员确认。</span>
          </article>
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader
          icon={ShieldCheck}
          title="企业权限矩阵"
          detail={`${enterprisePermissionMatrix.length} 个角色 · 后端授权事实来源`}
        />
        <div className="enterprise-permission-grid">
          {enterprisePermissionMatrix.map((entry) => (
            <article className="enterprise-permission-card" key={entry.role}>
              <div className="enterprise-permission-head">
                <strong>{entry.role}</strong>
                <Badge tone={entry.actions.includes('rbac.manage') ? 'warn' : 'neutral'}>
                  {entry.actions.length} actions
                </Badge>
              </div>
              <div className="permission-chip-row" aria-label={`${entry.role} 权限动作`}>
                {entry.actions.map((action) => (
                  <span className="allowed" key={action}>
                    {action}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

