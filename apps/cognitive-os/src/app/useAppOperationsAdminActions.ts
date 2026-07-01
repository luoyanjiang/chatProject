import { createAgentModelRouteActions } from './appAgentModelRouteActions';
import { createAuditExportActions } from './appAuditExportActions';
import { createConnectorSettingsActions } from './appConnectorSettingsActions';
import { createExternalSourcePolicyActions } from './appExternalSourcePolicyActions';
import { createGovernanceApprovalActions } from './appGovernanceApprovalActions';
import { createManagedAgentActions } from './appManagedAgentActions';
import { createRoleBindingActions } from './appRoleBindingActions';
import {
  cognitiveOsApi,
  cognitiveOsApiMode,
  cognitiveOsCommandApi,
  cognitiveOsResourceApi,
} from './appRuntime';
import { createWorkerCycleActions } from './appWorkerCycleActions';
import type { useAppNavigationRuntimeActions } from './useAppNavigationRuntimeActions';
import type { useAppSnapshotState } from './useAppSnapshotState';
import type { useAppWorkspaceModels } from './useAppWorkspaceModels';

type AppSnapshotState = ReturnType<typeof useAppSnapshotState>;
type AppWorkspaceModels = ReturnType<typeof useAppWorkspaceModels>;
type AppNavigationRuntimeActions = ReturnType<typeof useAppNavigationRuntimeActions>;

export function useAppOperationsAdminActions({
  models,
  runtimeActions,
  snapshotState,
}: {
  models: AppWorkspaceModels;
  runtimeActions: AppNavigationRuntimeActions;
  snapshotState: AppSnapshotState;
}) {
  const {
    agentModelProviders,
    agentModelRoutes,
    applySnapshotToState,
    auditEvents,
    buildCurrentSnapshot,
    channelMemberRows,
    connectorConfigs,
    externalInformationSourceRows,
    managedAgents,
    roleBindings,
    serviceCredentials,
    setAgentModelDryRunResults,
    setAgentModelProviders,
    setAgentModelRoutes,
    setServiceCredentials,
    setAgentMemories,
    setAgentSkills,
    setAuditExportStatus,
    setBackendInnovationOperations,
    setBackendWorkerCycles,
    setBackendWorkerOperationsOverview,
    setConnectorConfigs,
    setExternalInformationSourceRows,
    setJiraValidationResult,
    setManagedAgents,
    setPlaneValidationResult,
    setRoleBindings,
    setWorkflowOutboxItems,
    setWorkflowOutboxWorkerRuns,
    workflowOutboxItems,
  } = snapshotState;
  const { connectorDefinitions, selectedChannel } = models;
  const {
    addAuditEvent,
    persistBackendResourceMutation,
  } = runtimeActions;

  const connectorSettingsActions = createConnectorSettingsActions({
    connectorConfigs,
    connectorDefinitions,
    persistBackendResourceMutation,
    resourceApi: cognitiveOsResourceApi,
    setConnectorConfigs,
    setJiraValidationResult,
    setPlaneValidationResult,
  });

  const agentModelRouteActions = createAgentModelRouteActions({
    addAuditEvent,
    agentModelProviders,
    agentModelRoutes,
    resourceApi: cognitiveOsResourceApi,
    serviceCredentials,
    setAgentModelDryRunResults,
    setAgentModelProviders,
    setAgentModelRoutes,
    setServiceCredentials,
  });

  const managedAgentActions = createManagedAgentActions({
    addAuditEvent,
    apiMode: cognitiveOsApiMode,
    managedAgents,
    resourceApi: cognitiveOsResourceApi,
    setAgentMemories,
    setAgentSkills,
    setManagedAgents,
  });

  const auditExportActions = createAuditExportActions({
    apiMode: cognitiveOsApiMode,
    auditEvents,
    setAuditExportStatus,
  });

  const roleBindingActions = createRoleBindingActions({
    isBackendMode: cognitiveOsApiMode.mode === 'backend',
    resourceApi: cognitiveOsResourceApi,
    roleBindings,
    setRoleBindings,
    workspaceId: cognitiveOsApiMode.workspaceId,
  });

  const externalSourcePolicyActions = createExternalSourcePolicyActions({
    addAuditEvent,
    externalInformationSourceRows,
    isBackendMode: cognitiveOsApiMode.mode === 'backend',
    resourceApi: cognitiveOsResourceApi,
    setExternalInformationSourceRows,
  });

  const workerCycleActions = createWorkerCycleActions({
    api: cognitiveOsApi,
    apiMode: cognitiveOsApiMode,
    applySnapshotToState,
    commandApi: cognitiveOsCommandApi,
    resourceApi: cognitiveOsResourceApi,
    setBackendInnovationOperations,
    setBackendWorkerCycles,
    setBackendWorkerOperationsOverview,
    setWorkflowOutboxItems,
    setWorkflowOutboxWorkerRuns,
    workflowOutboxItems,
  });

  const governanceApprovalActions = createGovernanceApprovalActions({
    applySnapshotToState,
    buildCurrentSnapshot,
    channelMemberRows,
    commandApi: cognitiveOsCommandApi,
    isBackendMode: cognitiveOsApiMode.mode === 'backend',
    selectedChannelId: selectedChannel.id,
    workflowOutboxItems,
  });

  return {
    ...connectorSettingsActions,
    ...agentModelRouteActions,
    ...managedAgentActions,
    ...auditExportActions,
    ...roleBindingActions,
    ...externalSourcePolicyActions,
    ...workerCycleActions,
    ...governanceApprovalActions,
  };
}
