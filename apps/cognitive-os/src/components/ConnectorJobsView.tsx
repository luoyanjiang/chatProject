import { useState } from 'react';
import { Clock, UserCheck, X } from 'lucide-react';

import { Badge, PanelHeader, StructuredList } from './commonUi';
import { AgentRuntimeRunsPanel } from './AgentRuntimeRunsPanel';
import { BackendWorkerCyclePanel } from './BackendWorkerCyclePanel';
import { BackendApiBoundaryPanel } from './BackendApiBoundaryPanel';
import { ConnectorConfigurationPanel } from './ConnectorConfigurationPanel';
import { ConnectorJobListPanel } from './ConnectorJobListPanel';
import { ConnectorJobsSummaryPanel } from './ConnectorJobsSummaryPanel';
import { ConnectorWorkerRunsPanel } from './ConnectorWorkerRunsPanel';
import { ExternalScannerOperationsPanel } from './ExternalScannerOperationsPanel';
import { FailureRemediationPanel } from './FailureRemediationPanel';
import { GovernanceAuditTracePanel } from './GovernanceAuditTracePanel';
import { InnovationOperationsOverviewPanel } from './InnovationOperationsOverviewPanel';
import { ProjectStatusCallbackPanel } from './ProjectStatusCallbackPanel';
import { ResourceMutationAuditPanel } from './ResourceMutationAuditPanel';
import { WorkerOperationsOverviewPanel } from './WorkerOperationsOverviewPanel';
import { WorkflowWorkerRunsPanel } from './WorkflowWorkerRunsPanel';
import { WorkflowOutboxPanel } from './WorkflowOutboxPanel';
import {
  findRelatedActionAgentRun,
  workflowPayloadString,
  type ConnectorJobRecord,
} from './connectorOperationsModel';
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
  onFailJob,
  onMarkConfigured,
  onOpenProjectReview,
  onOpenPipeline,
  onOutboxTransition,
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
  onFailJob: (jobKey: string) => void;
  onMarkConfigured: (targetSystem: ProjectManagementTargetSystem) => void;
  onOpenProjectReview: (ideaId: string) => void;
  onOpenPipeline: () => void;
  onOutboxTransition: (itemId: string, transition: WorkflowOutboxTransition, errorMessage?: string) => void;
  onRetryJob: (jobKey: string) => void;
  onRunBackendWorkerCycle: () => void;
  onRunJob: (jobKey: string) => void;
  onRunOutboxWorkerBatch: () => void;
  onResolveExternalSourcePolicy: (sourceId: string, decision: 'approve' | 'keep_blocked') => void;
  onSetMode: (targetSystem: ProjectManagementTargetSystem, mode: ProjectManagementConnectorConfig['mode']) => void;
  onStatusFilterChange: (status: ProjectManagementConnectorJobStatus | 'all') => void;
  onToggleEnabled: (targetSystem: ProjectManagementTargetSystem) => void;
}) {
  type ApprovalRecord =
    | WorkerOperationsOverview['approvalQueue'][number]
    | WorkerOperationsOverview['approvalHistory'][number];
  const isApprovalHistoryRecord = (
    approval: ApprovalRecord,
  ): approval is WorkerOperationsOverview['approvalHistory'][number] => 'decision' in approval;
  const [selectedApprovalId, setSelectedApprovalId] = useState<string | undefined>();
  const [approvalReviewMode, setApprovalReviewMode] = useState<'inspect' | 'reject'>('inspect');
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionError, setRejectionError] = useState<string | undefined>();
  const approvalRecords = [...operationsOverview.approvalQueue, ...operationsOverview.approvalHistory];
  const selectedApproval = approvalRecords.find((approval) => approval.id === selectedApprovalId);
  const selectedApprovalHistory =
    selectedApproval && isApprovalHistoryRecord(selectedApproval) ? selectedApproval : undefined;
  const selectedApprovalOutboxItem = workflowOutboxItems.find((item) => item.id === selectedApprovalId);
  const selectedApprovalPayload = selectedApprovalOutboxItem?.payload ?? {};
  const selectedApprovalRelatedAgentRun = findRelatedActionAgentRun(workflowOutboxItems, selectedApprovalOutboxItem);
  const selectedApprovalRequestPayload =
    selectedApprovalPayload.requestPayload &&
    typeof selectedApprovalPayload.requestPayload === 'object' &&
    !Array.isArray(selectedApprovalPayload.requestPayload)
      ? selectedApprovalPayload.requestPayload
      : selectedApprovalPayload;
  const selectedApprovalIsClosed = Boolean(selectedApprovalHistory);
  const selectedApprovalOntologyRefs = Array.isArray(selectedApprovalPayload.ontologyRefs)
    ? selectedApprovalPayload.ontologyRefs.filter((ref): ref is string => typeof ref === 'string')
    : [];
  const selectedApprovalSourceRefs = Array.isArray(selectedApprovalPayload.sourceRefs)
    ? selectedApprovalPayload.sourceRefs.filter((ref): ref is string => typeof ref === 'string')
    : [];
  const selectedApprovalSignalId =
    typeof selectedApprovalPayload.signalId === 'string' ? selectedApprovalPayload.signalId : undefined;
  const selectedApprovalOpportunityId =
    typeof selectedApprovalPayload.opportunityId === 'string' ? selectedApprovalPayload.opportunityId : undefined;
  const selectedApprovalKnowledgeBaseRef =
    typeof selectedApprovalPayload.knowledgeBaseRef === 'string' ? selectedApprovalPayload.knowledgeBaseRef : undefined;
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
    setRejectionReason('');
    setRejectionError(undefined);
  };

  const closeApprovalDetail = () => {
    setSelectedApprovalId(undefined);
    setApprovalReviewMode('inspect');
    setRejectionReason('');
    setRejectionError(undefined);
  };

  const submitApprovalDecision = (decision: GovernanceApprovalDecision) => {
    if (!selectedApproval) {
      return;
    }

    const normalizedReason = rejectionReason.trim();
    if (decision === 'reject' && !normalizedReason) {
      setRejectionError('请输入拒绝原因。');
      return;
    }

    void Promise.resolve(
      onDecideGovernanceApproval(
        selectedApproval.id,
        decision,
        decision === 'reject' ? normalizedReason : undefined,
      ),
    ).then(closeApprovalDetail);
  };

  return (
    <>
    <section className="content-grid two-column">
      <WorkerOperationsOverviewPanel
        apiMode={apiMode}
        operationsOverview={operationsOverview}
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

      <FailureRemediationPanel
        auditEvents={auditEvents}
        connectorRemediationRecords={connectorRemediationRecords}
        operationsOverview={operationsOverview}
        onConnectorRemediationAction={onConnectorRemediationAction}
      />

      <GovernanceAuditTracePanel operationsOverview={operationsOverview} />

      <div className="panel wide">
        <PanelHeader icon={UserCheck} title="人工审批队列" detail={`${operationsOverview.approvalQueue.length} 个待处理请求`} />
        {operationsOverview.approvalQueue.length === 0 ? (
          <p className="body-copy">当前没有等待频道管理员处理的人工审批请求。</p>
        ) : (
          <div className="connector-job-list">
            {operationsOverview.approvalQueue.map((request) => {
              const requestOutboxItem = workflowOutboxItems.find((item) => item.id === request.id);
              const relatedAgentRun = findRelatedActionAgentRun(workflowOutboxItems, requestOutboxItem);
              const relatedAgentRunLabel =
                relatedAgentRun?.status === 'blocked'
                  ? '批准后放行 Agent Run'
                  : relatedAgentRun
                    ? `Agent Run ${relatedAgentRun.status}`
                    : undefined;

              return (
                <article className="connector-job-row" key={request.id}>
                  <div className="connector-job-main">
                    <div className="connector-job-heading">
                      <div>
                        <h3>{request.summary}</h3>
                        <p>{request.operation} · {request.sourceType} · {request.createdAt}</p>
                      </div>
                      <Badge tone={request.status === 'queued' ? 'warn' : request.status === 'failed' ? 'warn' : 'accent'}>
                        {request.status}
                      </Badge>
                    </div>
                    <div className="connector-job-meta">
                      <span>请求人 {request.requestedBy}</span>
                      <span>要求角色 {request.requiredRole}</span>
                      <span>原因 {request.reason || '等待管理员确认'}</span>
                      {relatedAgentRunLabel && <span>{relatedAgentRunLabel}</span>}
                    </div>
                  </div>
                  <div className="workflow-actions connector-job-actions">
                    <button
                      className="secondary-action"
                      onClick={() => openApprovalDetail(request.id)}
                      type="button"
                    >
                      详情
                    </button>
                    <button
                      className="primary-action"
                      onClick={() => {
                        openApprovalDetail(request.id);
                        void Promise.resolve(onDecideGovernanceApproval(request.id, 'approve')).then(closeApprovalDetail);
                      }}
                      type="button"
                    >
                      批准
                    </button>
                    <button
                      className="ghost-action"
                      onClick={() => openApprovalDetail(request.id, 'reject')}
                      type="button"
                    >
                      拒绝
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={Clock} title="审批历史" detail={`${operationsOverview.approvalHistory.length} 条已处理`} />
        {operationsOverview.approvalHistory.length === 0 ? (
          <p className="body-copy">暂无已处理审批。批准或拒绝后会在这里保留处理人、处理时间和原因。</p>
        ) : (
          <div className="connector-job-list">
            {operationsOverview.approvalHistory.map((approval) => (
              <article className="connector-job-row" key={approval.id}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{approval.summary}</h3>
                      <p>{approval.operation} · {approval.reviewedAt}</p>
                    </div>
                    <Badge tone={approval.decision === 'approved' ? 'positive' : 'warn'}>
                      {approval.decision === 'approved' ? '已批准' : '已拒绝'}
                    </Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>请求人 {approval.requestedBy}</span>
                    <span>处理人 {approval.reviewedBy}</span>
                    <span>原因 {approval.rejectionReason ?? approval.reason ?? '已确认执行'}</span>
                  </div>
                </div>
                <div className="workflow-actions connector-job-actions">
                  <button className="secondary-action" onClick={() => openApprovalDetail(approval.id)} type="button">
                    详情
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <ConnectorJobsSummaryPanel summary={summary} />

      <WorkflowOutboxPanel
        items={workflowOutboxItems}
        summary={workflowOutboxSummary}
        onOutboxTransition={onOutboxTransition}
        onRunOutboxWorkerBatch={onRunOutboxWorkerBatch}
      />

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
    {selectedApproval && (
      <aside className="ai-event-drawer approval-detail-drawer" aria-label="审批详情">
        <div className="rail-header">
          <div className="rail-title">
            <UserCheck size={20} aria-hidden="true" />
            <div>
              <strong>审批详情</strong>
              <span>{selectedApprovalIsClosed ? '已处理审批' : '待频道管理员确认'}</span>
            </div>
          </div>
          <button className="icon-button" onClick={closeApprovalDetail} type="button" aria-label="关闭审批详情">
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <section className="rail-section">
          <h2>{selectedApproval.summary}</h2>
          <StructuredList
            items={[
              ['请求人', selectedApproval.requestedBy],
              ['要求角色', selectedApproval.requiredRole],
              ['动作', selectedApproval.operation],
              ['目标对象', `${selectedApproval.targetType ?? selectedApproval.sourceType}:${selectedApproval.targetId ?? selectedApproval.id}`],
              ['创建时间', selectedApproval.createdAt],
            ]}
          />
        </section>

        {selectedApprovalHistory && (
          <section className="rail-section">
            <h2>处理结果</h2>
            <StructuredList
              items={[
                ['结果', selectedApprovalHistory.decision === 'approved' ? '已批准' : '已拒绝'],
                ['处理人', selectedApprovalHistory.reviewedBy],
                ['处理时间', selectedApprovalHistory.reviewedAt],
                ['拒绝原因', selectedApprovalHistory.rejectionReason ?? '无'],
              ]}
            />
          </section>
        )}

        {selectedApproval.sourceType === 'KnowledgeInteractionRecord' && (
          <section className="rail-section">
            <h2>知识回调上下文</h2>
            <StructuredList
              items={[
                ['知识库引用', selectedApprovalKnowledgeBaseRef ?? 'Knowledge OS'],
                ['关联机会', selectedApprovalOpportunityId ?? '未绑定'],
                ['生成信号', selectedApprovalSignalId ?? '未生成'],
                ['本体引用', selectedApprovalOntologyRefs.join('、') || '无'],
                ['来源引用', selectedApprovalSourceRefs.join('、') || '无'],
              ]}
            />
          </section>
        )}

        {selectedApproval.sourceType === 'ActionItem' && (
          <section className="rail-section">
            <h2>行动审批上下文</h2>
            <StructuredList
              items={[
                ['风险等级', workflowPayloadString(selectedApprovalPayload.riskLevel) ?? '未标注'],
                ['优先级', workflowPayloadString(selectedApprovalPayload.priority) ?? '未标注'],
                [
                  'Agent Run',
                  selectedApprovalRelatedAgentRun?.status === 'blocked'
                    ? '批准后放行 Agent Run'
                    : selectedApprovalRelatedAgentRun
                      ? `Agent Run ${selectedApprovalRelatedAgentRun.status}`
                      : '无',
                ],
              ]}
            />
          </section>
        )}

        {!selectedApprovalIsClosed && (
          <section className="rail-section">
            <h2>{approvalReviewMode === 'reject' ? '拒绝审批' : '审批处理'}</h2>
            <label className="approval-reject-field">
              <span>拒绝原因</span>
              <textarea
                aria-label="拒绝原因"
                onChange={(event) => {
                  setRejectionReason(event.target.value);
                  setRejectionError(undefined);
                }}
                placeholder="说明拒绝原因，便于请求人和 AI 后续学习"
                rows={4}
                value={rejectionReason}
              />
            </label>
            {rejectionError && <p className="notice-text">{rejectionError}</p>}
            <div className="workflow-actions approval-detail-actions">
              <button className="primary-action" onClick={() => submitApprovalDecision('approve')} type="button">
                批准并执行
              </button>
              <button className="ghost-action" onClick={() => submitApprovalDecision('reject')} type="button">
                拒绝并关闭
              </button>
            </div>
          </section>
        )}

        <section className="rail-section">
          <h2>原始请求</h2>
          <pre className="approval-payload-preview">
            {JSON.stringify(selectedApprovalRequestPayload, null, 2)}
          </pre>
        </section>
      </aside>
    )}
    </>
  );
}
