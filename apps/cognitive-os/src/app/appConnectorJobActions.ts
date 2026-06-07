import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';
import type { CognitiveOsBackendCommandApi } from '../domain/backendApi';
import {
  persistConnectorJobQueueResources,
  type BackendResourceMutationApi,
} from '../domain/backendResourceMutations';
import {
  applyConnectorRemediationAction,
  type ConnectorRemediationActionOptions,
} from '../domain/connectorRemediation';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import {
  buildProjectManagementConnectorJob,
  retryProjectManagementConnectorJob,
  runProjectManagementConnectorJob,
} from '../domain/selectors';
import type {
  AuditEvent,
  ConnectorRemediationRecord,
  IdeaRecord,
  ProjectHandoffStatus,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReadiness,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
} from '../domain/types';

interface CreateConnectorJobActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applySnapshotToState: (snapshot: CognitiveOsSnapshot) => void;
  commandApi?: CognitiveOsBackendCommandApi;
  connectorJobs: Record<string, ProjectManagementConnectorJob>;
  connectorReadinessByTarget: Record<ProjectManagementTargetSystem, ProjectManagementConnectorReadiness>;
  connectorRequests: Record<string, ProjectManagementConnectorRequest>;
  handoffRequest: ProjectManagementConnectorRequest;
  handoffStatusKey: string;
  isBackendMode: boolean;
  persistBackendResourceMutation: (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => void;
  setActiveIdeaLifecycleStatus: (status: IdeaRecord['status']) => void;
  setAuditEvents: (updater: (current: AuditEvent[]) => AuditEvent[]) => void;
  setConnectorJobs: (
    updater: (
      current: Record<string, ProjectManagementConnectorJob>,
    ) => Record<string, ProjectManagementConnectorJob>,
  ) => void;
  setConnectorRequests: (
    updater: (
      current: Record<string, ProjectManagementConnectorRequest>,
    ) => Record<string, ProjectManagementConnectorRequest>,
  ) => void;
  setConnectorRemediationRecords: (
    updater: (current: ConnectorRemediationRecord[]) => ConnectorRemediationRecord[],
  ) => void;
  setHandoffStatuses: (
    updater: (current: Record<string, ProjectHandoffStatus>) => Record<string, ProjectHandoffStatus>,
  ) => void;
  setIsAiEventPanelDismissed: (value: boolean) => void;
  setIsAiEventPanelOpen: (value: boolean) => void;
}

export function createConnectorJobActions({
  addAuditEvent,
  applySnapshotToState,
  commandApi,
  connectorJobs,
  connectorReadinessByTarget,
  connectorRequests,
  handoffRequest,
  handoffStatusKey,
  isBackendMode,
  persistBackendResourceMutation,
  setActiveIdeaLifecycleStatus,
  setAuditEvents,
  setConnectorJobs,
  setConnectorRequests,
  setConnectorRemediationRecords,
  setHandoffStatuses,
  setIsAiEventPanelDismissed,
  setIsAiEventPanelOpen,
}: CreateConnectorJobActionsOptions) {
  const resolveConnectorRequest = (jobKey: string) => {
    if (jobKey === handoffStatusKey) {
      return handoffRequest;
    }

    return connectorRequests[jobKey];
  };

  const handleQueueConnectorJob = () => {
    const job = buildProjectManagementConnectorJob(handoffRequest);
    setConnectorJobs((current) => ({ ...current, [handoffStatusKey]: job }));
    setConnectorRequests((current) => ({ ...current, [handoffStatusKey]: handoffRequest }));
    persistBackendResourceMutation((api) => persistConnectorJobQueueResources(api, { job, request: handoffRequest }), {
      operation: '创建项目管理 Connector Job',
      resourceId: job.id,
      resourceTable: 'connector_requests/connector_jobs',
    });
  };

  const handleRunConnectorJob = (jobKey: string) => {
    const job = connectorJobs[jobKey];
    const request = resolveConnectorRequest(jobKey);
    if (!job || !request) {
      return;
    }

    if (commandApi) {
      void commandApi
        .runConnectorJob(job.id, {
          actor: 'connector-worker',
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          setIsAiEventPanelOpen(true);
          setIsAiEventPanelDismissed(false);
        })
        .catch(() => undefined);
      return;
    }

    const readiness = connectorReadinessByTarget[request.targetSystem];
    const result = runProjectManagementConnectorJob(job, request, 'connector-worker', {
      connectorReadiness: readiness.canRunLive ? readiness : undefined,
    });
    setConnectorJobs((current) => ({ ...current, [jobKey]: result.item }));

    if (result.item.status === 'succeeded') {
      setHandoffStatuses((current) => ({ ...current, [jobKey]: 'sent' }));
      if (jobKey === handoffStatusKey) {
        setActiveIdeaLifecycleStatus('In Production');
      }
    }

    addAuditEvent(result.auditEvent);
  };

  const handleFailConnectorJob = (jobKey: string) => {
    const job = connectorJobs[jobKey];
    const request = resolveConnectorRequest(jobKey);
    if (!job || !request) {
      return;
    }

    const result = runProjectManagementConnectorJob(job, request, 'connector-worker', {
      outcome: 'transient_error',
    });
    setConnectorJobs((current) => ({ ...current, [jobKey]: result.item }));
    addAuditEvent(result.auditEvent);
  };

  const handleRetryConnectorJob = (jobKey: string) => {
    const job = connectorJobs[jobKey];
    if (!job) {
      return;
    }

    const result = retryProjectManagementConnectorJob(job, 'connector-worker', {
      reason: job.status === 'dead_letter' || job.status === 'blocked' ? '人工重放连接器作业' : undefined,
    });
    setConnectorJobs((current) => ({ ...current, [jobKey]: result.item }));
    addAuditEvent(result.auditEvent);
  };

  const handleConnectorRemediationAction = (
    jobId: string,
    mode: ConnectorRemediationActionOptions['mode'],
    reason?: string,
  ) => {
    const jobEntry = Object.entries(connectorJobs).find(([, job]) => job.id === jobId);
    if (!jobEntry) {
      return;
    }

    const [jobKey, job] = jobEntry;
    const normalizedReason = reason ?? job.lastErrorMessage ?? job.lastErrorCode ?? '连接器故障处置';

    if (commandApi && isBackendMode) {
      void commandApi
        .applyConnectorRemediation(job.id, {
          actor: 'operations-admin',
          mode,
          reason: normalizedReason,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          setIsAiEventPanelOpen(false);
          setIsAiEventPanelDismissed(true);
        })
        .catch(() => undefined);
      return;
    }

    const result = applyConnectorRemediationAction(job, {
      actor: 'operations-admin',
      mode,
      now: new Date().toISOString(),
      reason: normalizedReason,
    });

    setConnectorRemediationRecords((current) => [result.record, ...current].slice(0, 12));
    if (result.job) {
      const nextJob = result.job;
      setConnectorJobs((current) => ({ ...current, [jobKey]: nextJob }));
    }
    setAuditEvents((current) => [...result.auditEvents, ...current].slice(0, 8));
  };

  return {
    handleConnectorRemediationAction,
    handleFailConnectorJob,
    handleQueueConnectorJob,
    handleRetryConnectorJob,
    handleRunConnectorJob,
  };
}
