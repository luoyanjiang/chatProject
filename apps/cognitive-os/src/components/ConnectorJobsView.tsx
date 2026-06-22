import { useEffect, useRef, useState } from 'react';

import { AgentRuntimeRunsPanel } from './AgentRuntimeRunsPanel';
import { BackendWorkerCyclePanel } from './BackendWorkerCyclePanel';
import { BackendApiBoundaryPanel } from './BackendApiBoundaryPanel';
import { ConnectorConfigurationPanel } from './ConnectorConfigurationPanel';
import { ConnectorJobListPanel } from './ConnectorJobListPanel';
import { ConnectorJobsSummaryPanel } from './ConnectorJobsSummaryPanel';
import { ConnectorWorkerRunsPanel } from './ConnectorWorkerRunsPanel';
import { ExternalScannerOperationsPanel } from './ExternalScannerOperationsPanel';
import { FailureRemediationPanel } from './FailureRemediationPanel';
import { AuditEventDetailGrid } from './AuditEventDetails';
import { GovernanceAuditTracePanel } from './GovernanceAuditTracePanel';
import { GovernanceApprovalDetailDrawer } from './GovernanceApprovalDetailDrawer';
import { GovernanceApprovalHistoryPanel } from './GovernanceApprovalHistoryPanel';
import { GovernanceApprovalQueuePanel } from './GovernanceApprovalQueuePanel';
import { InnovationOperationsOverviewPanel } from './InnovationOperationsOverviewPanel';
import { ProjectStatusCallbackPanel } from './ProjectStatusCallbackPanel';
import { ResourceMutationAuditPanel } from './ResourceMutationAuditPanel';
import { WorkerOperationsOverviewPanel, type WorkerRemediationTarget } from './WorkerOperationsOverviewPanel';
import { WorkflowWorkerRunsPanel } from './WorkflowWorkerRunsPanel';
import { WorkflowOutboxPanel } from './WorkflowOutboxPanel';
import { type ConnectorJobRecord } from './connectorOperationsModel';
import type { AuditExportIntegrationFilter } from '../domain/auditExportFilters';
import type { CognitiveOsApiMode } from '../domain/backendApi';
import type { BackendResourceDescriptor } from '../domain/backendResources';
import type { ConnectorRemediationActionOptions } from '../domain/connectorRemediation';
import type { GovernanceApprovalDecision } from '../domain/governanceApproval';
import type { WorkflowOutboxItem, WorkflowOutboxSummary, WorkflowOutboxTransition, WorkflowOutboxWorkerRun } from '../domain/workflowOutbox';
import type { ExternalScannerOperationsOverview } from '../domain/externalScannerOperations';
import type { WorkerOperationsOverview } from '../domain/workerOperations';
import type {
  AgentRoleTemplate,
  AgentRuntimeRun,
  AgentTraceProjection,
  AuditEvent,
  BackendWorkerCycleRun,
  ConnectorRemediationRecord,
  ConnectorWorkerRun,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorDefinition,
  ProjectManagementConnectorJobStatus,
  ProjectManagementConnectorJobSummary,
  ProjectManagementConnectorReadiness,
  ProjectManagementTargetSystem,
} from '../domain/types';

export function ConnectorJobsView({
  apiMode,
  agentRoleTemplates,
  agentRuntimeRuns,
  agentTraceProjection,
  auditEvents,
  backendResourceCatalog,
  backendWorkerCycles,
  configs,
  connectorRemediationRecords,
  definitions,
  externalScannerOperations,
  innovationOperationsSource,
  operationsOverview,
  readinessByTarget,
  records,
  statusFilter,
  summary,
  connectorWorkerRuns,
  workflowOutboxItems,
  workflowOutboxSummary,
  workflowOutboxWorkerRuns,
  onDecideGovernanceApproval,
  onConnectorRemediationAction,
  onExportNexaosAudit,
  onFailJob,
  onMarkConfigured,
  onOpenProjectReview,
  onOpenPipeline,
  onOpenNexaosAuditEvent,
  onOutboxTransition,
  onReplayWorkflowOutboxItem,
  onRetryJob,
  onRunBackendWorkerCycle,
  onRunJob,
  onRunOutboxWorkerBatch,
  onResolveExternalSourcePolicy,
  onSetMode,
  onStatusFilterChange,
  onToggleEnabled,
}: {
  apiMode: CognitiveOsApiMode;
  agentRoleTemplates: AgentRoleTemplate[];
  agentRuntimeRuns: AgentRuntimeRun[];
  agentTraceProjection: AgentTraceProjection;
  auditEvents: AuditEvent[];
  backendResourceCatalog: BackendResourceDescriptor[];
  backendWorkerCycles: BackendWorkerCycleRun[];
  connectorWorkerRuns: ConnectorWorkerRun[];
  configs: Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>;
  connectorRemediationRecords: ConnectorRemediationRecord[];
  definitions: ProjectManagementConnectorDefinition[];
  externalScannerOperations: ExternalScannerOperationsOverview;
  innovationOperationsSource: 'backend' | 'local';
  operationsOverview: WorkerOperationsOverview;
  readinessByTarget: Record<ProjectManagementTargetSystem, ProjectManagementConnectorReadiness>;
  records: ConnectorJobRecord[];
  statusFilter: ProjectManagementConnectorJobStatus | 'all';
  summary: ProjectManagementConnectorJobSummary;
  workflowOutboxItems: WorkflowOutboxItem[];
  workflowOutboxSummary: WorkflowOutboxSummary;
  workflowOutboxWorkerRuns: WorkflowOutboxWorkerRun[];
  onDecideGovernanceApproval: (
    itemId: string,
    decision: GovernanceApprovalDecision,
    rejectionReason?: string,
  ) => void;
  onConnectorRemediationAction: (
    jobId: string,
    mode: ConnectorRemediationActionOptions['mode'],
    reason?: string,
  ) => void;
  onExportNexaosAudit: (integration: AuditExportIntegrationFilter) => void;
  onFailJob: (jobKey: string) => void;
  onMarkConfigured: (targetSystem: ProjectManagementTargetSystem) => void;
  onOpenProjectReview: (ideaId: string) => void;
  onOpenPipeline: () => void;
  onOpenNexaosAuditEvent: (auditEventId: string) => void;
  onOutboxTransition: (itemId: string, transition: WorkflowOutboxTransition, errorMessage?: string) => void;
  onReplayWorkflowOutboxItem: (itemId: string, reason: string) => void;
  onRetryJob: (jobKey: string) => void;
  onRunBackendWorkerCycle: () => void;
  onRunJob: (jobKey: string) => void;
  onRunOutboxWorkerBatch: () => void;
  onResolveExternalSourcePolicy: (sourceId: string, decision: 'approve' | 'keep_blocked') => void;
  onSetMode: (targetSystem: ProjectManagementTargetSystem, mode: ProjectManagementConnectorConfig['mode']) => void;
  onStatusFilterChange: (status: ProjectManagementConnectorJobStatus | 'all') => void;
  onToggleEnabled: (targetSystem: ProjectManagementTargetSystem) => void;
}) {
  const [selectedApprovalId, setSelectedApprovalId] = useState<string | undefined>();
  const [approvalReviewMode, setApprovalReviewMode] = useState<'inspect' | 'reject'>('inspect');
  const [focusedNexaosAuditEventId, setFocusedNexaosAuditEventId] = useState<string | undefined>();
  const [workerRemediationFocus, setWorkerRemediationFocus] = useState<WorkerRemediationTarget | undefined>();
  const failureRemediationTargetRef = useRef<HTMLDivElement | null>(null);
  const nexaosAuditTargetRef = useRef<HTMLDivElement | null>(null);
  const workflowOutboxTargetRef = useRef<HTMLDivElement | null>(null);
  const approvalRecords = [...operationsOverview.approvalQueue, ...operationsOverview.approvalHistory];
  const selectedApproval = approvalRecords.find((approval) => approval.id === selectedApprovalId);
  const focusedNexaosAuditEvent = auditEvents.find((event) => event.id === focusedNexaosAuditEventId);
  const externalSourceGovernanceAuditEvents = auditEvents
    .filter((event) =>
      [
        'external_source.policy_approved',
        'external_source.policy_blocked',
        'external_scanner.source_blocked',
        'external_scanner.legal_review_required',
      ].includes(event.action),
    )
    .slice(0, 6);

  const openApprovalDetail = (approvalId: string, mode: 'inspect' | 'reject' = 'inspect') => {
    setSelectedApprovalId(approvalId);
    setApprovalReviewMode(mode);
  };

  const closeApprovalDetail = () => {
    setSelectedApprovalId(undefined);
    setApprovalReviewMode('inspect');
  };

  const approveQueuedApproval = (approvalId: string, decision: GovernanceApprovalDecision) => {
    openApprovalDetail(approvalId);
    void Promise.resolve(onDecideGovernanceApproval(approvalId, decision)).then(closeApprovalDetail);
  };

  const openWorkerRemediationTarget = (target: WorkerRemediationTarget) => {
    setWorkerRemediationFocus(target);
    if (target === 'connector') {
      onStatusFilterChange('dead_letter');
    }
  };

  const openNexaosAuditEvent = (auditEventId: string) => {
    setFocusedNexaosAuditEventId(auditEventId);
    onOpenNexaosAuditEvent(auditEventId);
  };

  useEffect(() => {
    if (!workerRemediationFocus) {
      return;
    }
    const element =
      workerRemediationFocus === 'connector' ? failureRemediationTargetRef.current : workflowOutboxTargetRef.current;
    element?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    element?.focus?.({ preventScroll: true });
  }, [workerRemediationFocus]);

  useEffect(() => {
    if (!focusedNexaosAuditEventId) {
      return;
    }

    nexaosAuditTargetRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    nexaosAuditTargetRef.current?.focus?.({ preventScroll: true });
  }, [focusedNexaosAuditEventId]);

  return (
    <>
    <section className="content-grid two-column">
      <WorkerOperationsOverviewPanel
        apiMode={apiMode}
        operationsOverview={operationsOverview}
        onExportNexaosAudit={onExportNexaosAudit}
        onOpenNexaosAuditEvent={openNexaosAuditEvent}
        onOpenRemediationTarget={openWorkerRemediationTarget}
        onReplayWorkflowOutboxItem={onReplayWorkflowOutboxItem}
        onRunBackendWorkerCycle={onRunBackendWorkerCycle}
      />

      <ExternalScannerOperationsPanel
        externalScannerOperations={externalScannerOperations}
        governanceAuditEvents={externalSourceGovernanceAuditEvents}
        onResolveExternalSourcePolicy={onResolveExternalSourcePolicy}
      />

      <BackendWorkerCyclePanel backendWorkerCycles={backendWorkerCycles} />

      <ProjectStatusCallbackPanel
        projects={operationsOverview.projectStatusProjects}
        summary={operationsOverview.projectStatusSummary}
        onOpenProjectReview={onOpenProjectReview}
      />

      <InnovationOperationsOverviewPanel operationsOverview={operationsOverview} source={innovationOperationsSource} />

      <AgentRuntimeRunsPanel
        agentRoleTemplates={agentRoleTemplates}
        agentRuntimeRuns={agentRuntimeRuns}
        agentTraceProjection={agentTraceProjection}
        operationsOverview={operationsOverview}
      />

      <ResourceMutationAuditPanel operationsOverview={operationsOverview} />

      <div className="worker-remediation-target wide" ref={failureRemediationTargetRef} tabIndex={-1}>
        {workerRemediationFocus === 'connector' && (
          <p className="worker-remediation-focus" role="status" aria-label="Worker 处置定位">
            已定位 Connector Dead-letter：先核对失败原因和外部回执，再使用下方处置或重放入口。
          </p>
        )}
        <FailureRemediationPanel
          auditEvents={auditEvents}
          connectorRemediationRecords={connectorRemediationRecords}
          operationsOverview={operationsOverview}
          onConnectorRemediationAction={onConnectorRemediationAction}
        />
      </div>

      <div className="worker-remediation-target wide" ref={nexaosAuditTargetRef} tabIndex={-1}>
        {focusedNexaosAuditEventId && (
          <p className="worker-remediation-focus" role="status" aria-label="NexaOS 审计定位">
            已定位 fan-out 审计：{focusedNexaosAuditEventId}。先核对失败摘要、目标和 metadata，再决定是否修复配置后重放。
          </p>
        )}
        {focusedNexaosAuditEvent ? (
          <div className="audit-list" aria-label="已定位 fan-out 审计">
            <article className="audit-row">
              <strong>{focusedNexaosAuditEvent.action}</strong>
              <span>
                {focusedNexaosAuditEvent.targetType} · {focusedNexaosAuditEvent.targetId} · {focusedNexaosAuditEvent.summary}
              </span>
              <AuditEventDetailGrid event={focusedNexaosAuditEvent} />
            </article>
          </div>
        ) : focusedNexaosAuditEventId ? (
          <p className="body-copy">当前快照未包含该审计事件；已按事件 ID 执行审计导出过滤。</p>
        ) : null}
        <GovernanceAuditTracePanel operationsOverview={operationsOverview} />
      </div>

      <GovernanceApprovalQueuePanel
        approvalQueue={operationsOverview.approvalQueue}
        workflowOutboxItems={workflowOutboxItems}
        onApprove={approveQueuedApproval}
        onOpenApprovalDetail={openApprovalDetail}
      />

      <GovernanceApprovalHistoryPanel
        approvalHistory={operationsOverview.approvalHistory}
        onOpenApprovalDetail={openApprovalDetail}
      />

      <ConnectorJobsSummaryPanel summary={summary} />

      <div className="worker-remediation-target wide" ref={workflowOutboxTargetRef} tabIndex={-1}>
        {workerRemediationFocus === 'workflow' && (
          <p className="worker-remediation-focus" role="status" aria-label="Worker 处置定位">
            已定位 Workflow Outbox：先核对死信和重试项，再运行批次或重放单项。
          </p>
        )}
        <WorkflowOutboxPanel
          items={workflowOutboxItems}
          summary={workflowOutboxSummary}
          onOutboxTransition={onOutboxTransition}
          onRunOutboxWorkerBatch={onRunOutboxWorkerBatch}
        />
      </div>

      <WorkflowWorkerRunsPanel runs={workflowOutboxWorkerRuns} />

      <ConnectorWorkerRunsPanel runs={connectorWorkerRuns} />

      <BackendApiBoundaryPanel resources={backendResourceCatalog} />

      <ConnectorConfigurationPanel
        configs={configs}
        definitions={definitions}
        readinessByTarget={readinessByTarget}
        onMarkConfigured={onMarkConfigured}
        onSetMode={onSetMode}
        onToggleEnabled={onToggleEnabled}
      />

      <ConnectorJobListPanel
        readinessByTarget={readinessByTarget}
        records={records}
        statusFilter={statusFilter}
        summary={summary}
        onFailJob={onFailJob}
        onOpenPipeline={onOpenPipeline}
        onRetryJob={onRetryJob}
        onRunJob={onRunJob}
        onStatusFilterChange={onStatusFilterChange}
      />
    </section>
    <GovernanceApprovalDetailDrawer
      approval={selectedApproval}
      reviewMode={approvalReviewMode}
      workflowOutboxItems={workflowOutboxItems}
      onClose={closeApprovalDetail}
      onDecideGovernanceApproval={onDecideGovernanceApproval}
    />
    </>
  );
}
