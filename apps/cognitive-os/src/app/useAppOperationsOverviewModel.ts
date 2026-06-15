import { useMemo } from 'react';

import type { ConnectorJobRecord } from '../components/connectorOperationsModel';
import { buildBackendResourceCatalog } from '../domain/backendResources';
import { buildExternalScannerOperationsOverview } from '../domain/externalScannerOperations';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import {
  buildAgentRoleTemplates,
  buildAgentTraceProjection,
} from '../domain/selectors';
import type {
  ChannelKnowledgePacket,
  ProductionWorkOrder,
} from '../domain/types';
import {
  buildWorkerOperationsOverview,
  resolveEffectiveWorkerOperationsOverview,
  type InnovationOperationsReadModel,
  type WorkerOperationsOverview,
} from '../domain/workerOperations';

export function useAppOperationsOverviewModel({
  backendInnovationOperations,
  backendWorkerOperationsOverview,
  channelKnowledgePacket,
  connectorJobRecords,
  productionWorkOrders,
  snapshot,
  workspaceProductionWorkOrders,
}: {
  backendInnovationOperations?: InnovationOperationsReadModel;
  backendWorkerOperationsOverview?: WorkerOperationsOverview;
  channelKnowledgePacket: ChannelKnowledgePacket;
  connectorJobRecords: ConnectorJobRecord[];
  productionWorkOrders: ProductionWorkOrder[];
  snapshot: CognitiveOsSnapshot;
  workspaceProductionWorkOrders: ProductionWorkOrder[];
}) {
  const agentRoleTemplates = useMemo(() => buildAgentRoleTemplates(), []);
  const agentTraceProjection = useMemo(
    () => buildAgentTraceProjection(snapshot.agentRuntimeRuns, snapshot.channelMembers),
    [snapshot.agentRuntimeRuns, snapshot.channelMembers],
  );
  const connectorJobs = connectorJobRecords.map((record) => record.job);
  const now = new Date().toISOString();
  const workerOperationsOverview = buildWorkerOperationsOverview({
    actions: snapshot.actions,
    auditEvents: snapshot.auditEvents,
    agentTraceProjection,
    agentRuntimeRuns: snapshot.agentRuntimeRuns,
    backendResourceMutationReceipts: snapshot.backendResourceMutationReceipts,
    backendWorkerCycles: snapshot.backendWorkerCycles,
    channelWorkflowRuns: snapshot.channelWorkflowRuns,
    connectorJobs,
    connectorRemediationRecords: snapshot.connectorRemediationRecords,
    connectorWorkerRuns: snapshot.connectorWorkerRuns,
    knowledgeInteractions: snapshot.knowledgeInteractionRecords,
    now,
    opportunities: snapshot.opportunities,
    productionWorkOrders: workspaceProductionWorkOrders,
    signals: snapshot.signals,
    workflowOutboxItems: snapshot.workflowOutboxItems,
    workflowOutboxWorkerRuns: snapshot.workflowOutboxWorkerRuns,
  });
  const effectiveWorkerOperationsOverview = resolveEffectiveWorkerOperationsOverview({
    backendInnovationOperations,
    backendWorkerOperationsOverview,
    localOverview: workerOperationsOverview,
  });
  const externalScannerOperationsOverview = buildExternalScannerOperationsOverview({
    jobs: snapshot.externalScannerJobs,
    now,
    runs: snapshot.externalInformationScanRuns,
    sources: snapshot.externalInformationSources,
  });
  const backendResourceCatalog = buildBackendResourceCatalog(snapshot, {
    channelKnowledgePackets: [channelKnowledgePacket],
    productionWorkOrders,
  });

  return {
    agentRoleTemplates,
    agentTraceProjection,
    backendResourceCatalog,
    effectiveWorkerOperationsOverview,
    externalScannerOperationsOverview,
    workerOperationsOverview,
  };
}
