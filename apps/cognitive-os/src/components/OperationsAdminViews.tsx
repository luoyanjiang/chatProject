import { AgentManagementView } from './AgentManagementView';
import { ConnectorJobsView } from './ConnectorJobsView';
import { SettingsView } from './SettingsView';
import type { ConnectorJobRecord } from './connectorOperationsModel';
import type { AuditExportFilters, JiraConnectorSettings, RoleBindingStatus } from './settingsModel';
import type { AuditExportIntegrationFilter } from '../domain/auditExportFilters';
import type {
  CognitiveOsApiContract,
  CognitiveOsApiMode,
  CognitiveOsBackendHealth,
  CognitiveOsBackendReadiness,
  JiraConnectorValidationResult,
  PlaneConnectorValidationResult,
} from '../domain/backendApi';
import type { BackendResourceDescriptor } from '../domain/backendResources';
import type { ConnectorRemediationActionOptions } from '../domain/connectorRemediation';
import type { EnterpriseRoleBinding } from '../domain/enterpriseAccess';
import type { ExternalScannerOperationsOverview } from '../domain/externalScannerOperations';
import type { GovernanceApprovalDecision } from '../domain/governanceApproval';
import type { WorkerOperationsOverview } from '../domain/workerOperations';
import type {
  WorkflowOutboxItem,
  WorkflowOutboxSummary,
  WorkflowOutboxTransition,
  WorkflowOutboxWorkerRun,
} from '../domain/workflowOutbox';
import type {
  AgentModelDryRunResult,
  AgentModelProviderCatalogItem,
  AgentModelRoute,
  AgentModelServiceCredential,
} from '../domain/agentModelSettings';
import type { UserChannelPreference, WorkspaceViewKey } from '../domain/workspaceNavigation';
import type {
  AgentMemoryRecord,
  AgentRoleTemplate,
  AgentRuntimeRun,
  AgentSkillDefinition,
  AgentTraceProjection,
  AuditEvent,
  BackendWorkerCycleRun,
  Channel,
  ChannelCanvas,
  ChannelList,
  ChannelMessage,
  ConnectorRemediationRecord,
  ConnectorWorkerRun,
  ManagedAgentDefinition,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorDefinition,
  ProjectManagementConnectorJobStatus,
  ProjectManagementConnectorJobSummary,
  ProjectManagementConnectorReadiness,
  ProjectManagementTargetSystem,
} from '../domain/types';

export function OperationsAdminViews({
  activeView,
  agentMemories,
  agentModelDryRunResults,
  agentSkills,
  agentModelProviders,
  agentModelRoutes,
  agentRoleTemplates,
  agentRuntimeRuns,
  agentTraceProjection,
  apiMode,
  auditEvents,
  auditExportStatus,
  backendApiContract,
  backendHealth,
  backendReadiness,
  backendResourceCatalog,
  backendWorkerCycles,
  channelCanvases,
  channelLists,
  channelMessages,
  channels,
  configs,
  connectorDefinitions,
  connectorRemediationRecords,
  connectorWorkerRuns,
  externalScannerOperations,
  innovationOperationsSource,
  jiraValidationResult,
  managedAgents,
  operationsOverview,
  planeValidationResult,
  readinessByTarget,
  records,
  roleBindings,
  serviceCredentials,
  statusFilter,
  summary,
  userChannelPreferences,
  workflowOutboxItems,
  workflowOutboxSummary,
  workflowOutboxWorkerRuns,
  onAddExternalScannerRoleBinding,
  onAgentModelCredentialChange,
  onAgentModelProviderChange,
  onAgentModelRouteChange,
  onAgentModelRouteDryRun,
  onAuditExport,
  onConnectorRemediationAction,
  onCreateAgentMemory,
  onCreateManagedAgent,
  onCreateRoleBinding,
  onDecideGovernanceApproval,
  onDeleteRoleBinding,
  onExportNexaosAudit,
  onFailJob,
  onMarkConfigured,
  onOpenNexaosAuditEvent,
  onOpenOperations,
  onOpenPipeline,
  onOpenProjectReview,
  onOutboxTransition,
  onReplayWorkflowOutboxItem,
  onRemoveManagedAgent,
  onResolveExternalSourcePolicy,
  onRetryJob,
  onRunBackendWorkerCycle,
  onRunJob,
  onRunOutboxWorkerBatch,
  onSetMode,
  onStatusFilterChange,
  onToggleEnabled,
  onToggleManagedAgentStatus,
  onToggleRoleBindingStatus,
  onUpdateJiraConnectorSettings,
  onValidateJiraConnector,
  onValidatePlaneConnector,
}: {
  activeView: WorkspaceViewKey;
  agentMemories: AgentMemoryRecord[];
  agentModelDryRunResults: Record<string, AgentModelDryRunResult>;
  agentSkills: AgentSkillDefinition[];
  agentModelProviders: AgentModelProviderCatalogItem[];
  agentModelRoutes: AgentModelRoute[];
  agentRoleTemplates: AgentRoleTemplate[];
  agentRuntimeRuns: AgentRuntimeRun[];
  agentTraceProjection: AgentTraceProjection;
  apiMode: CognitiveOsApiMode;
  auditEvents: AuditEvent[];
  auditExportStatus?: string;
  backendApiContract?: CognitiveOsApiContract;
  backendHealth?: CognitiveOsBackendHealth;
  backendReadiness?: CognitiveOsBackendReadiness;
  backendResourceCatalog: BackendResourceDescriptor[];
  backendWorkerCycles: BackendWorkerCycleRun[];
  channelCanvases: ChannelCanvas[];
  channelLists: ChannelList[];
  channelMessages: ChannelMessage[];
  channels: Channel[];
  configs: Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>;
  connectorDefinitions: ProjectManagementConnectorDefinition[];
  connectorRemediationRecords: ConnectorRemediationRecord[];
  connectorWorkerRuns: ConnectorWorkerRun[];
  externalScannerOperations: ExternalScannerOperationsOverview;
  innovationOperationsSource: 'backend' | 'local';
  jiraValidationResult?: JiraConnectorValidationResult;
  managedAgents: ManagedAgentDefinition[];
  operationsOverview: WorkerOperationsOverview;
  planeValidationResult?: PlaneConnectorValidationResult;
  readinessByTarget: Record<ProjectManagementTargetSystem, ProjectManagementConnectorReadiness>;
  records: ConnectorJobRecord[];
  roleBindings: EnterpriseRoleBinding[];
  serviceCredentials: AgentModelServiceCredential[];
  statusFilter: ProjectManagementConnectorJobStatus | 'all';
  summary: ProjectManagementConnectorJobSummary;
  userChannelPreferences: Record<string, UserChannelPreference>;
  workflowOutboxItems: WorkflowOutboxItem[];
  workflowOutboxSummary: WorkflowOutboxSummary;
  workflowOutboxWorkerRuns: WorkflowOutboxWorkerRun[];
  onAddExternalScannerRoleBinding: () => void;
  onAgentModelCredentialChange: (credential: AgentModelServiceCredential) => void;
  onAgentModelProviderChange: (provider: AgentModelProviderCatalogItem) => void;
  onAgentModelRouteChange: (route: AgentModelRoute) => void;
  onAgentModelRouteDryRun: (routeId: string) => void;
  onAuditExport: (filters?: AuditExportFilters) => void;
  onConnectorRemediationAction: (
    jobId: string,
    mode: ConnectorRemediationActionOptions['mode'],
    reason?: string,
  ) => void;
  onCreateAgentMemory: (memory: Omit<AgentMemoryRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onCreateManagedAgent: (
    agent: Omit<ManagedAgentDefinition, 'id' | 'status'>,
    skills?: AgentSkillDefinition[],
  ) => void;
  onCreateRoleBinding: (binding: EnterpriseRoleBinding) => void;
  onDecideGovernanceApproval: (
    itemId: string,
    decision: GovernanceApprovalDecision,
    rejectionReason?: string,
  ) => void;
  onDeleteRoleBinding: (bindingId: string) => void;
  onExportNexaosAudit: (integration: AuditExportIntegrationFilter) => void;
  onFailJob: (jobKey: string) => void;
  onMarkConfigured: (targetSystem: ProjectManagementTargetSystem) => void;
  onOpenNexaosAuditEvent: (auditEventId: string) => void;
  onOpenOperations: () => void;
  onOpenPipeline: () => void;
  onOpenProjectReview: (ideaId: string) => void;
  onOutboxTransition: (itemId: string, transition: WorkflowOutboxTransition, errorMessage?: string) => void;
  onReplayWorkflowOutboxItem: (itemId: string, reason: string) => void;
  onRemoveManagedAgent: (agentId: string) => void;
  onResolveExternalSourcePolicy: (sourceId: string, decision: 'approve' | 'keep_blocked') => void;
  onRetryJob: (jobKey: string) => void;
  onRunBackendWorkerCycle: () => void;
  onRunJob: (jobKey: string) => void;
  onRunOutboxWorkerBatch: () => void;
  onSetMode: (targetSystem: ProjectManagementTargetSystem, mode: ProjectManagementConnectorConfig['mode']) => void;
  onStatusFilterChange: (status: ProjectManagementConnectorJobStatus | 'all') => void;
  onToggleEnabled: (targetSystem: ProjectManagementTargetSystem) => void;
  onToggleManagedAgentStatus: (agentId: string) => void;
  onToggleRoleBindingStatus: (bindingId: string, status: RoleBindingStatus) => void;
  onUpdateJiraConnectorSettings: (settings: JiraConnectorSettings) => void;
  onValidateJiraConnector: () => void;
  onValidatePlaneConnector: () => void;
}) {
  if (activeView === 'agents') {
    return (
      <AgentManagementView
        agentModelProviders={agentModelProviders}
        agentModelRoutes={agentModelRoutes}
        agentRoleTemplates={agentRoleTemplates}
        agentMemories={agentMemories}
        agentSkills={agentSkills}
        channelMessages={channelMessages}
        channels={channels}
        managedAgents={managedAgents}
        serviceCredentials={serviceCredentials}
        onCreateAgentMemory={onCreateAgentMemory}
        onCreateManagedAgent={onCreateManagedAgent}
        onRemoveManagedAgent={onRemoveManagedAgent}
        onToggleManagedAgentStatus={onToggleManagedAgentStatus}
      />
    );
  }

  if (activeView === 'jobs') {
    return (
      <ConnectorJobsView
        apiMode={apiMode}
        agentRoleTemplates={agentRoleTemplates}
        agentRuntimeRuns={agentRuntimeRuns}
        agentTraceProjection={agentTraceProjection}
        auditEvents={auditEvents}
        backendResourceCatalog={backendResourceCatalog}
        backendWorkerCycles={backendWorkerCycles}
        configs={configs}
        connectorRemediationRecords={connectorRemediationRecords}
        connectorWorkerRuns={connectorWorkerRuns}
        definitions={connectorDefinitions}
        externalScannerOperations={externalScannerOperations}
        innovationOperationsSource={innovationOperationsSource}
        operationsOverview={operationsOverview}
        readinessByTarget={readinessByTarget}
        records={records}
        statusFilter={statusFilter}
        summary={summary}
        workflowOutboxItems={workflowOutboxItems}
        workflowOutboxSummary={workflowOutboxSummary}
        workflowOutboxWorkerRuns={workflowOutboxWorkerRuns}
        onConnectorRemediationAction={onConnectorRemediationAction}
        onDecideGovernanceApproval={onDecideGovernanceApproval}
        onExportNexaosAudit={onExportNexaosAudit}
        onFailJob={onFailJob}
        onMarkConfigured={onMarkConfigured}
        onOpenNexaosAuditEvent={onOpenNexaosAuditEvent}
        onOpenPipeline={onOpenPipeline}
        onOpenProjectReview={onOpenProjectReview}
        onOutboxTransition={onOutboxTransition}
        onReplayWorkflowOutboxItem={onReplayWorkflowOutboxItem}
        onResolveExternalSourcePolicy={onResolveExternalSourcePolicy}
        onRetryJob={onRetryJob}
        onRunBackendWorkerCycle={onRunBackendWorkerCycle}
        onRunJob={onRunJob}
        onRunOutboxWorkerBatch={onRunOutboxWorkerBatch}
        onSetMode={onSetMode}
        onStatusFilterChange={onStatusFilterChange}
        onToggleEnabled={onToggleEnabled}
      />
    );
  }

  if (activeView === 'settings') {
    return (
      <SettingsView
        apiMode={apiMode}
        agentModelDryRunResults={agentModelDryRunResults}
        agentModelProviders={agentModelProviders}
        agentModelRoutes={agentModelRoutes}
        auditEvents={auditEvents}
        auditExportStatus={auditExportStatus}
        backendApiContract={backendApiContract}
        backendHealth={backendHealth}
        backendReadiness={backendReadiness}
        channelCanvases={channelCanvases}
        channelLists={channelLists}
        channels={channels}
        connectorConfigs={configs}
        connectorDefinitions={connectorDefinitions}
        jiraValidationResult={jiraValidationResult}
        planeValidationResult={planeValidationResult}
        roleBindings={roleBindings}
        serviceCredentials={serviceCredentials}
        userChannelPreferences={userChannelPreferences}
        onAddExternalScannerRoleBinding={onAddExternalScannerRoleBinding}
        onAgentModelCredentialChange={onAgentModelCredentialChange}
        onAgentModelProviderChange={onAgentModelProviderChange}
        onAgentModelRouteChange={onAgentModelRouteChange}
        onAgentModelRouteDryRun={onAgentModelRouteDryRun}
        onAuditExport={onAuditExport}
        onCreateRoleBinding={onCreateRoleBinding}
        onDeleteRoleBinding={onDeleteRoleBinding}
        onOpenOperations={onOpenOperations}
        onToggleRoleBindingStatus={onToggleRoleBindingStatus}
        onUpdateJiraConnectorSettings={onUpdateJiraConnectorSettings}
        onValidateJiraConnector={onValidateJiraConnector}
        onValidatePlaneConnector={onValidatePlaneConnector}
      />
    );
  }

  return null;
}
