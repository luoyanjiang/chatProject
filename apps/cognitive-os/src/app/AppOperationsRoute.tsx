import { OperationsAdminViews } from '../components/OperationsAdminViews';
import { createSourceChannelOrganizationScope } from '../domain/workspaceNavigation';
import { cognitiveOsApiMode } from './appRuntime';
import type { useAppNavigationRuntimeActions } from './useAppNavigationRuntimeActions';
import type { useAppOperationsAdminActions } from './useAppOperationsAdminActions';
import type { useAppProjectDeliveryActions } from './useAppProjectDeliveryActions';
import type { useAppSnapshotState } from './useAppSnapshotState';
import type { useAppWorkspaceModels } from './useAppWorkspaceModels';

interface AppOperationsRouteProps {
  models: ReturnType<typeof useAppWorkspaceModels>;
  operationsAdminActions: ReturnType<typeof useAppOperationsAdminActions>;
  projectDeliveryActions: ReturnType<typeof useAppProjectDeliveryActions>;
  runtimeActions: ReturnType<typeof useAppNavigationRuntimeActions>;
  snapshotState: ReturnType<typeof useAppSnapshotState>;
}

export function AppOperationsRoute({
  models,
  operationsAdminActions,
  projectDeliveryActions,
  runtimeActions,
  snapshotState,
}: AppOperationsRouteProps) {
  const {
    activeView,
    agentMemories,
    agentSkills,
    agentModelDryRunResults,
    agentModelProviders,
    agentModelRoutes,
    agentRuntimeRuns,
    auditEvents,
    auditExportStatus,
    backendApiContract,
    backendHealth,
    backendInnovationOperations,
    backendReadiness,
    backendWorkerCycles,
    channelCanvases,
    channelLists,
    channelMessageRows,
    channelRows,
    connectorConfigs,
    connectorJobStatusFilter,
    connectorRemediationRecords,
    connectorWorkerRuns,
    ideaRows,
    jiraValidationResult,
    managedAgents,
    planeValidationResult,
    roleBindings,
    serviceCredentials,
    setConnectorJobStatusFilter,
    userChannelPreferences,
    workflowOutboxItems,
    workflowOutboxWorkerRuns,
  } = snapshotState;
  const {
    agentRoleTemplates,
    agentTraceProjection,
    backendResourceCatalog,
    connectorDefinitions,
    connectorJobSummary,
    connectorReadinessByTarget,
    effectiveWorkerOperationsOverview,
    externalScannerOperationsOverview,
    selectedChannel,
    visibleConnectorJobRecords,
    workflowOutboxSummary,
  } = models;
  const { openWorkspaceView } = runtimeActions;
  const { handleConnectorRemediationAction, handleFailConnectorJob, handleRetryConnectorJob, handleRunConnectorJob } =
    projectDeliveryActions;
  const {
    handleAddExternalScannerRoleBinding,
    handleCreateAgentMemory,
    handleAgentModelCredentialChange,
    handleAgentModelProviderChange,
    handleAgentModelRouteChange,
    handleAgentModelRouteDryRun,
    handleAuditExport,
    handleCreateManagedAgent,
    handleCreateRoleBinding,
    handleDeleteRoleBinding,
    handleGovernanceApprovalDecision,
    handleMarkConnectorConfigured,
    handleOutboxTransition,
    handleReplayWorkflowOutboxItem,
    handleRemoveManagedAgent,
    handleResolveExternalSourcePolicy,
    handleRunBackendWorkerCycle,
    handleRunOutboxWorkerBatch,
    handleSetConnectorMode,
    handleToggleConnectorEnabled,
    handleToggleManagedAgentStatus,
    handleToggleRoleBindingStatus,
    handleUpdateJiraConnectorSettings,
    handleValidateJiraConnector,
    handleValidatePlaneConnector,
  } = operationsAdminActions;
  const nexaosAuditIntegrationFor = (auditEventId: string) => {
    const auditEvent = auditEvents.find((event) => event.id === auditEventId);
    const fanoutTarget = auditEvent?.metadata?.fanoutTarget;

    if (fanoutTarget === 'jira') {
      return 'jira_fanout' as const;
    }

    if (fanoutTarget === 'slack') {
      return 'slack_fanout' as const;
    }

    return undefined;
  };

  return (
    <OperationsAdminViews
      activeView={activeView}
      agentMemories={agentMemories}
      agentSkills={agentSkills}
      agentModelDryRunResults={agentModelDryRunResults}
      agentModelProviders={agentModelProviders}
      agentModelRoutes={agentModelRoutes}
      agentRoleTemplates={agentRoleTemplates}
      agentRuntimeRuns={agentRuntimeRuns}
      agentTraceProjection={agentTraceProjection}
      apiMode={cognitiveOsApiMode}
      auditEvents={auditEvents}
      auditExportStatus={auditExportStatus}
      backendApiContract={backendApiContract}
      backendHealth={backendHealth}
      backendReadiness={backendReadiness}
      backendResourceCatalog={backendResourceCatalog}
      backendWorkerCycles={backendWorkerCycles}
      channelCanvases={channelCanvases}
      channelLists={channelLists}
      channelMessages={channelMessageRows}
      channels={channelRows}
      configs={connectorConfigs}
      connectorDefinitions={connectorDefinitions}
      connectorRemediationRecords={connectorRemediationRecords}
      connectorWorkerRuns={connectorWorkerRuns}
      externalScannerOperations={externalScannerOperationsOverview}
      innovationOperationsSource={backendInnovationOperations ? 'backend' : 'local'}
      jiraValidationResult={jiraValidationResult}
      managedAgents={managedAgents}
      operationsOverview={effectiveWorkerOperationsOverview}
      planeValidationResult={planeValidationResult}
      readinessByTarget={connectorReadinessByTarget}
      records={visibleConnectorJobRecords}
      roleBindings={roleBindings}
      serviceCredentials={serviceCredentials}
      statusFilter={connectorJobStatusFilter}
      summary={connectorJobSummary}
      userChannelPreferences={userChannelPreferences}
      workflowOutboxItems={workflowOutboxItems}
      workflowOutboxSummary={workflowOutboxSummary}
      workflowOutboxWorkerRuns={workflowOutboxWorkerRuns}
      onAddExternalScannerRoleBinding={handleAddExternalScannerRoleBinding}
      onAgentModelCredentialChange={handleAgentModelCredentialChange}
      onAgentModelProviderChange={handleAgentModelProviderChange}
      onAgentModelRouteChange={handleAgentModelRouteChange}
      onAgentModelRouteDryRun={handleAgentModelRouteDryRun}
      onAuditExport={handleAuditExport}
      onConnectorRemediationAction={handleConnectorRemediationAction}
      onCreateAgentMemory={handleCreateAgentMemory}
      onCreateManagedAgent={handleCreateManagedAgent}
      onCreateRoleBinding={handleCreateRoleBinding}
      onDecideGovernanceApproval={handleGovernanceApprovalDecision}
      onDeleteRoleBinding={handleDeleteRoleBinding}
      onExportNexaosAudit={(integration) => handleAuditExport({ integration })}
      onFailJob={handleFailConnectorJob}
      onMarkConfigured={handleMarkConnectorConfigured}
      onOpenNexaosAuditEvent={(auditEventId) => {
        const integration = nexaosAuditIntegrationFor(auditEventId);
        handleAuditExport(integration ? { auditEventId, integration } : { auditEventId });
      }}
      onOpenOperations={() => openWorkspaceView('jobs')}
      onOpenPipeline={() => openWorkspaceView('pipeline')}
      onOpenProjectReview={(ideaId) => {
        const idea = ideaRows.find((item) => item.id === ideaId);
        openWorkspaceView('review', {
          focusIdeaId: ideaId,
          organizationScope: createSourceChannelOrganizationScope(idea?.sourceChannelId ?? selectedChannel.id),
          preserveOrganizationScope: true,
        });
      }}
      onOutboxTransition={handleOutboxTransition}
      onReplayWorkflowOutboxItem={handleReplayWorkflowOutboxItem}
      onRemoveManagedAgent={handleRemoveManagedAgent}
      onResolveExternalSourcePolicy={handleResolveExternalSourcePolicy}
      onRetryJob={handleRetryConnectorJob}
      onRunBackendWorkerCycle={handleRunBackendWorkerCycle}
      onRunJob={handleRunConnectorJob}
      onRunOutboxWorkerBatch={handleRunOutboxWorkerBatch}
      onSetMode={handleSetConnectorMode}
      onStatusFilterChange={setConnectorJobStatusFilter}
      onToggleEnabled={handleToggleConnectorEnabled}
      onToggleManagedAgentStatus={handleToggleManagedAgentStatus}
      onToggleRoleBindingStatus={handleToggleRoleBindingStatus}
      onUpdateJiraConnectorSettings={handleUpdateJiraConnectorSettings}
      onValidateJiraConnector={handleValidateJiraConnector}
      onValidatePlaneConnector={handleValidatePlaneConnector}
    />
  );
}
