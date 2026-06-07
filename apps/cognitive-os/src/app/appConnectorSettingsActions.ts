import type {
  CognitiveOsBackendResourceApi,
  JiraConnectorValidationResult,
  PlaneConnectorValidationResult,
} from '../domain/backendApi';
import type { BackendResourceMutationApi } from '../domain/backendResourceMutations';
import { persistConnectorConfigResource } from '../domain/backendResourceMutations';
import type {
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorDefinition,
  ProjectManagementTargetSystem,
} from '../domain/types';
import {
  buildJiraConnectorSettings,
  configuredSecretsForJiraSettings,
  type JiraConnectorSettings,
} from '../components/settingsModel';
import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';

interface CreateConnectorSettingsActionsOptions {
  connectorConfigs: Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>;
  connectorDefinitions: ProjectManagementConnectorDefinition[];
  persistBackendResourceMutation: (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => void;
  resourceApi?: CognitiveOsBackendResourceApi;
  setConnectorConfigs: (
    updater: (
      current: Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>,
    ) => Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>,
  ) => void;
  setJiraValidationResult: (result: JiraConnectorValidationResult) => void;
  setPlaneValidationResult: (result: PlaneConnectorValidationResult) => void;
}

export function createConnectorSettingsActions({
  connectorConfigs,
  connectorDefinitions,
  persistBackendResourceMutation,
  resourceApi,
  setConnectorConfigs,
  setJiraValidationResult,
  setPlaneValidationResult,
}: CreateConnectorSettingsActionsOptions) {
  const persistConnectorConfig = (operation: string, nextConfig: ProjectManagementConnectorConfig) => {
    persistBackendResourceMutation((api) => persistConnectorConfigResource(api, nextConfig), {
      operation,
      resourceId: nextConfig.targetSystem,
      resourceTable: 'connector_configs',
    });
  };

  const handleMarkConnectorConfigured = (targetSystem: ProjectManagementTargetSystem) => {
    const definition = connectorDefinitions.find((item) => item.targetSystem === targetSystem);
    if (!definition) {
      return;
    }

    const nextConfig: ProjectManagementConnectorConfig = {
      ...connectorConfigs[targetSystem],
      targetSystem,
      enabled: true,
      mode: 'live',
      configuredSecrets: definition.requiredSecrets,
      ownerRole: connectorConfigs[targetSystem]?.ownerRole ?? 'platform-admin',
      lastValidatedAt: new Date(0).toISOString(),
    };

    setConnectorConfigs((current) => ({
      ...current,
      [targetSystem]: nextConfig,
    }));
    persistConnectorConfig('标记 Connector 已配置', nextConfig);
  };

  const handleValidatePlaneConnector = () => {
    if (!resourceApi) {
      handleMarkConnectorConfigured('plane');
      return;
    }

    void resourceApi
      .validatePlaneConnector({})
      .then((validation) => {
        setPlaneValidationResult(validation);
        if (validation.status === 'ready') {
          const nextConfig: ProjectManagementConnectorConfig = {
            ...connectorConfigs.plane,
            configuredSecrets: ['PLANE_BASE_URL', 'PLANE_WORKSPACE_SLUG', 'PLANE_API_KEY'],
            enabled: true,
            lastValidatedAt: validation.checkedAt,
            mode: 'live',
            targetSystem: 'plane',
          };

          setConnectorConfigs((current) => ({
            ...current,
            plane: nextConfig,
          }));
          persistConnectorConfig('写入 Plane Connector 校验结果', nextConfig);
        }
      })
      .catch((error: unknown) => {
        setPlaneValidationResult({
          targetSystem: 'plane',
          status: 'failed',
          checkedAt: new Date().toISOString(),
          missingFields: [],
          errorCode: 'FRONTEND_VALIDATE_ERROR',
          errorMessage: error instanceof Error ? error.message : 'Plane validation failed.',
        });
      });
  };

  const handleValidateJiraConnector = () => {
    const jiraSettings = buildJiraConnectorSettings(connectorConfigs.jira);
    const jiraSecretRefConfig = {
      apiTokenRef: jiraSettings.secretRefs.apiToken,
      authMode: jiraSettings.authMode,
      baseUrlRef: jiraSettings.secretRefs.baseUrl,
      bearerTokenRef: jiraSettings.secretRefs.bearerToken,
      cloudIdRef: jiraSettings.secretRefs.cloudId,
      deploymentKind: jiraSettings.deploymentKind,
      emailRef: jiraSettings.secretRefs.email,
      fieldMap: jiraSettings.fieldMap,
      issueTypeMap: jiraSettings.issueTypeMap,
      personalAccessTokenRef: jiraSettings.secretRefs.personalAccessToken,
      projectKeyRef: jiraSettings.secretRefs.projectKey,
      webhookSecretRef: jiraSettings.secretRefs.webhookSecret,
    };

    if (!resourceApi) {
      handleMarkConnectorConfigured('jira');
      setJiraValidationResult({
        targetSystem: 'jira',
        deploymentKind: jiraSecretRefConfig.deploymentKind,
        status: 'not_configured',
        checkedAt: new Date().toISOString(),
        missingFields: [],
        errorCode: 'LOCAL_SECRET_RESOLVER_UNAVAILABLE',
        errorMessage: '本地模式只展示 Jira secret ref；真实校验需要后端 secret resolver。',
        repairActions: ['切换到后端模式连接 secret resolver 后重新校验 Jira。'],
      });
      return;
    }

    void resourceApi
      .validateJiraConnector(jiraSecretRefConfig)
      .then((validation) => {
        setJiraValidationResult(validation);
        if (validation.status === 'ready') {
          const nextConfig: ProjectManagementConnectorConfig = {
            ...connectorConfigs.jira,
            configuredSecrets: [
              'JIRA_BASE_URL',
              'JIRA_PROJECT_KEY',
              'JIRA_EMAIL',
              'JIRA_API_TOKEN',
            ],
            enabled: true,
            jira: jiraSettings,
            lastValidatedAt: validation.checkedAt,
            mode: 'live',
            targetSystem: 'jira',
          };

          setConnectorConfigs((current) => ({
            ...current,
            jira: nextConfig,
          }));
          persistConnectorConfig('写入 Jira Connector 校验结果', nextConfig);
        }
      })
      .catch((error: unknown) => {
        setJiraValidationResult({
          targetSystem: 'jira',
          deploymentKind: jiraSecretRefConfig.deploymentKind,
          status: 'failed',
          checkedAt: new Date().toISOString(),
          missingFields: [],
          errorCode: 'FRONTEND_VALIDATE_ERROR',
          errorMessage: error instanceof Error ? error.message : 'Jira validation failed.',
          repairActions: ['检查后端 /api/connectors/jira/validate 是否可访问后重试。'],
        });
      });
  };

  const handleUpdateJiraConnectorSettings = (jiraSettings: JiraConnectorSettings) => {
    const currentConfig = connectorConfigs.jira;
    const nextConfig: ProjectManagementConnectorConfig = {
      ...(currentConfig ?? {
        configuredSecrets: [],
        enabled: true,
        mode: 'mock' as const,
        ownerRole: 'platform-admin',
        targetSystem: 'jira' as const,
      }),
      configuredSecrets: configuredSecretsForJiraSettings(jiraSettings),
      enabled: true,
      jira: jiraSettings,
      targetSystem: 'jira',
    };

    setConnectorConfigs((current) => ({
      ...current,
      jira: nextConfig,
    }));
    persistConnectorConfig('更新 Jira Connector 字段映射', nextConfig);
  };

  const handleSetConnectorMode = (
    targetSystem: ProjectManagementTargetSystem,
    mode: ProjectManagementConnectorConfig['mode'],
  ) => {
    const nextConfig: ProjectManagementConnectorConfig = {
      ...(connectorConfigs[targetSystem] ?? {
        targetSystem,
        enabled: true,
        configuredSecrets: [],
        ownerRole: 'platform-admin',
      }),
      mode,
    };

    setConnectorConfigs((current) => ({
      ...current,
      [targetSystem]: nextConfig,
    }));
    persistConnectorConfig('切换 Connector 模式', nextConfig);
  };

  const handleToggleConnectorEnabled = (targetSystem: ProjectManagementTargetSystem) => {
    const nextConfig: ProjectManagementConnectorConfig = {
      ...connectorConfigs[targetSystem],
      enabled: !connectorConfigs[targetSystem].enabled,
    };

    setConnectorConfigs((current) => ({
      ...current,
      [targetSystem]: nextConfig,
    }));
    persistConnectorConfig('启停 Connector', nextConfig);
  };

  return {
    handleMarkConnectorConfigured,
    handleSetConnectorMode,
    handleToggleConnectorEnabled,
    handleUpdateJiraConnectorSettings,
    handleValidateJiraConnector,
    handleValidatePlaneConnector,
  };
}
