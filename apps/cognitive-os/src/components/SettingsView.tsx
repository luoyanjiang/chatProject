import { SettingsAgentModelPanel } from './SettingsAgentModelPanel';
import { SettingsAuditExportPanel } from './SettingsAuditPanel';
import { SettingsConnectorPanel } from './SettingsConnectorPanel';
import {
  SettingsEnterprisePermissionMatrixPanel,
  SettingsRoleBindingsPanel,
} from './SettingsAccessPanels';
import {
  SettingsBackendBoundaryPanel,
  SettingsGovernanceBoundaryPanel,
  SettingsOperationsPanel,
  SettingsSharedPermissionSummaryPanel,
  SettingsSystemOverviewPanel,
} from './SettingsSummaryPanels';
import type {
  AuditExportFilters,
  JiraConnectorSettings,
  RoleBindingStatus,
} from './settingsModel';
import { buildExternalCollaborationGovernanceSummary } from './settingsModel';
import type {
  CognitiveOsApiContract,
  CognitiveOsApiMode,
  CognitiveOsBackendHealth,
  CognitiveOsBackendReadiness,
  JiraConnectorValidationResult,
  PlaneConnectorValidationResult,
} from '../domain/backendApi';
import type { EnterpriseRoleBinding } from '../domain/enterpriseAccess';
import type {
  AgentModelDryRunResult,
  AgentModelProviderCatalogItem,
  AgentModelRoute,
  AgentModelServiceCredential,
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
  onAgentModelCredentialChange,
  onAgentModelProviderChange,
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
  onAgentModelCredentialChange: (credential: AgentModelServiceCredential) => void;
  onAgentModelProviderChange: (provider: AgentModelProviderCatalogItem) => void;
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
  const externalCollaborationChannelCount = channels.filter((channel) => channel.visibility === 'external').length;
  const externalCollaborationGovernanceSummary = buildExternalCollaborationGovernanceSummary(channels);
  const documentChannelScopeCount = new Set(channelCanvases.map((canvas) => canvas.channelId)).size;
  const listChannelScopeCount = new Set(channelLists.map((list) => list.channelId)).size;
  const joinedChannelCount = channels.filter((channel) => userChannelPreferences[channel.id]?.isJoined).length;
  const followedChannelCount = channels.filter((channel) => userChannelPreferences[channel.id]?.isFollowed).length;

  return (
    <section className="content-grid two-column">
      <SettingsSystemOverviewPanel
        apiMode={apiMode}
        channelCount={channels.length}
        followedChannelCount={followedChannelCount}
        joinedChannelCount={joinedChannelCount}
      />
      <SettingsOperationsPanel onOpenOperations={onOpenOperations} />
      <SettingsSharedPermissionSummaryPanel
        documentChannelScopeCount={documentChannelScopeCount}
        externalCollaborationChannelCount={externalCollaborationChannelCount}
        externalCollaborationGovernanceSummary={externalCollaborationGovernanceSummary}
        listChannelScopeCount={listChannelScopeCount}
      />
      <SettingsConnectorPanel
        connectorConfigs={connectorConfigs}
        connectorDefinitions={connectorDefinitions}
        jiraValidationResult={jiraValidationResult}
        planeValidationResult={planeValidationResult}
        onUpdateJiraConnectorSettings={onUpdateJiraConnectorSettings}
        onValidateJiraConnector={onValidateJiraConnector}
        onValidatePlaneConnector={onValidatePlaneConnector}
      />
      <SettingsBackendBoundaryPanel
        apiMode={apiMode}
        backendApiContract={backendApiContract}
        backendHealth={backendHealth}
        backendReadiness={backendReadiness}
      />
      <SettingsAuditExportPanel
        apiMode={apiMode}
        auditEvents={auditEvents}
        auditExportStatus={auditExportStatus}
        onAuditExport={onAuditExport}
      />
      <SettingsRoleBindingsPanel
        apiMode={apiMode}
        roleBindings={roleBindings}
        onAddExternalScannerRoleBinding={onAddExternalScannerRoleBinding}
        onCreateRoleBinding={onCreateRoleBinding}
        onDeleteRoleBinding={onDeleteRoleBinding}
        onToggleRoleBindingStatus={onToggleRoleBindingStatus}
      />
      <SettingsAgentModelPanel
        agentModelDryRunResults={agentModelDryRunResults}
        agentModelProviders={agentModelProviders}
        agentModelRoutes={agentModelRoutes}
        serviceCredentials={serviceCredentials}
        onAgentModelCredentialChange={onAgentModelCredentialChange}
        onAgentModelProviderChange={onAgentModelProviderChange}
        onAgentModelRouteChange={onAgentModelRouteChange}
        onAgentModelRouteDryRun={onAgentModelRouteDryRun}
      />
      <SettingsGovernanceBoundaryPanel />
      <SettingsEnterprisePermissionMatrixPanel />
    </section>
  );
}
