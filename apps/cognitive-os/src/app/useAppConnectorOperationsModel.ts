import { useMemo } from 'react';

import { type ConnectorJobRecord } from '../components/connectorOperationsModel';
import { buildProjectHandoffOperationTimeline } from '../domain/handoffOperations';
import {
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorReadiness,
  buildProjectManagementConnectorRequest,
  getProjectManagementConnectorJobsByStatus,
  listProjectManagementConnectorDefinitions,
  summarizeProjectManagementConnectorJobs,
} from '../domain/selectors';
import { summarizeWorkflowOutboxItems } from '../domain/workflowOutbox';
import type {
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorJobStatus,
  ProjectManagementConnectorReadiness,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
} from '../domain/types';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';

export function useAppConnectorOperationsModel({
  connectorConfigs,
  connectorJobs,
  connectorJobStatusFilter,
  connectorRequests,
  handoffStatusKey,
  handoffTargetSystem,
  projectHandoff,
  projectPackage,
  workflowOutboxItems,
}: {
  connectorConfigs: Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>;
  connectorJobs: Record<string, ProjectManagementConnectorJob>;
  connectorJobStatusFilter: ProjectManagementConnectorJobStatus | 'all';
  connectorRequests: Record<string, ProjectManagementConnectorRequest>;
  handoffStatusKey: string;
  handoffTargetSystem: ProjectManagementTargetSystem;
  projectHandoff: ProjectHandoffPayload;
  projectPackage: ProjectInitiationPackage;
  workflowOutboxItems: WorkflowOutboxItem[];
}) {
  const adapterPayload = buildProjectManagementAdapterPayload(projectHandoff, handoffTargetSystem);
  const connectorRequest = buildProjectManagementConnectorRequest(adapterPayload);
  const connectorDefinitions = useMemo(() => listProjectManagementConnectorDefinitions(), []);
  const connectorReadinessByTarget = useMemo(
    () =>
      Object.fromEntries(
        connectorDefinitions.map((definition) => [
          definition.targetSystem,
          buildProjectManagementConnectorReadiness(definition, connectorConfigs[definition.targetSystem]),
        ]),
      ) as Record<ProjectManagementTargetSystem, ProjectManagementConnectorReadiness>,
    [connectorConfigs, connectorDefinitions],
  );
  const connectorReadiness = connectorReadinessByTarget[handoffTargetSystem];
  const connectorJob = connectorJobs[handoffStatusKey];
  const connectorReceipt = connectorJob?.receipt;
  const handoffOperationTimeline = buildProjectHandoffOperationTimeline({
    connectorJob,
    handoffPayload: projectHandoff,
    projectPackage,
    targetSystem: handoffTargetSystem,
    workflowOutboxItems,
  });
  const connectorJobRecords: ConnectorJobRecord[] = Object.entries(connectorJobs).map(([key, job]) => ({
    key,
    job,
    request: connectorRequests[key] ?? (key === handoffStatusKey ? connectorRequest : undefined),
  }));
  const connectorJobSummary = summarizeProjectManagementConnectorJobs(connectorJobRecords.map((record) => record.job));
  const workflowOutboxSummary = summarizeWorkflowOutboxItems(workflowOutboxItems);
  const visibleConnectorJobIds = new Set(
    getProjectManagementConnectorJobsByStatus(
      connectorJobRecords.map((record) => record.job),
      connectorJobStatusFilter === 'all' ? undefined : connectorJobStatusFilter,
    ).map((job) => job.id),
  );
  const visibleConnectorJobRecords = connectorJobRecords.filter((record) => visibleConnectorJobIds.has(record.job.id));

  return {
    adapterPayload,
    connectorDefinitions,
    connectorJob,
    connectorJobRecords,
    connectorJobSummary,
    connectorReadiness,
    connectorReadinessByTarget,
    connectorReceipt,
    connectorRequest,
    handoffOperationTimeline,
    visibleConnectorJobRecords,
    workflowOutboxSummary,
  };
}
