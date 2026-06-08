import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Clock,
  DatabaseZap,
  ListChecks,
  Network,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';

import { Badge, PanelHeader, StructuredList } from './commonUi';
import { AgentRuntimeRunsPanel } from './AgentRuntimeRunsPanel';
import { BackendWorkerCyclePanel } from './BackendWorkerCyclePanel';
import { ExternalScannerOperationsPanel } from './ExternalScannerOperationsPanel';
import { FailureRemediationPanel } from './FailureRemediationPanel';
import { InnovationOperationsOverviewPanel } from './InnovationOperationsOverviewPanel';
import { ProjectStatusCallbackPanel } from './ProjectStatusCallbackPanel';
import { ResourceMutationAuditPanel } from './ResourceMutationAuditPanel';
import { WorkerOperationsOverviewPanel } from './WorkerOperationsOverviewPanel';
import {
  connectorJobStatusOptions,
  connectorJobTone,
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
  const hasJobs = summary.total > 0;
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

      <div className="panel wide">
        <PanelHeader icon={ShieldCheck} title="治理与审计追踪" detail={`${operationsOverview.governanceSummary.auditTraceCount} 条审计`} />
        <div className="connector-job-summary">
          <div>
            <span>待审批</span>
            <strong>{operationsOverview.governanceSummary.approvalRequiredCount}</strong>
          </div>
          <div>
            <span>保护资源</span>
            <strong>{operationsOverview.governanceSummary.protectedResources.length}</strong>
          </div>
          <div>
            <span>最近审计</span>
            <strong>{operationsOverview.governanceSummary.recentAuditTraces.length}</strong>
          </div>
        </div>
        <div className="connector-config-meta">
          {operationsOverview.governanceSummary.protectedResources.map((resource) => (
            <span key={resource}>{resource}</span>
          ))}
        </div>
        {operationsOverview.governanceSummary.recentAuditTraces.length === 0 ? (
          <p className="body-copy">暂无审计事件。审批、立项、交接、工单和知识同步动作会进入这里。</p>
        ) : (
          <div className="failure-signal-list">
            {operationsOverview.governanceSummary.recentAuditTraces.map((trace) => (
              <article className="artifact-row" key={trace.id}>
                <span>
                  {trace.action} · {trace.targetLabel} · {trace.summary}
                </span>
                <Badge tone={trace.relatedRisk === 'high' ? 'warn' : 'accent'}>{trace.actor}</Badge>
              </article>
            ))}
          </div>
        )}
      </div>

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

      <div className="panel wide">
        <PanelHeader icon={Clock} title="Connector Jobs" detail={`${summary.total} 个异步作业`} />
        <div className="connector-job-summary">
          <div>
            <span>排队</span>
            <strong>{summary.queued}</strong>
          </div>
          <div>
            <span>失败</span>
            <strong>{summary.failed}</strong>
          </div>
          <div>
            <span>可重试</span>
            <strong>{summary.retryable}</strong>
          </div>
          <div>
            <span>完成</span>
            <strong>{summary.succeeded}</strong>
          </div>
          <div>
            <span>阻塞</span>
            <strong>{summary.blocked}</strong>
          </div>
          <div>
            <span>死信</span>
            <strong>{summary.deadLetter}</strong>
          </div>
          <div>
            <span>下次重试</span>
            <strong>{summary.nextRetryAt ?? '无'}</strong>
          </div>
        </div>
        <p className="body-copy">
          外部项目系统的推送不再是一次性按钮，而是可观察、可重试、可审计的异步作业。
        </p>
      </div>

      <div className="panel wide">
        <PanelHeader icon={RefreshCw} title="Workflow Outbox" detail={`${workflowOutboxSummary.total} 个待处理意图`} />
        <div className="connector-job-summary">
          <div>
            <span>排队</span>
            <strong>{workflowOutboxSummary.queued}</strong>
          </div>
          <div>
            <span>运行</span>
            <strong>{workflowOutboxSummary.running}</strong>
          </div>
          <div>
            <span>完成</span>
            <strong>{workflowOutboxSummary.succeeded}</strong>
          </div>
          <div>
            <span>失败</span>
            <strong>{workflowOutboxSummary.failed}</strong>
          </div>
          <div>
            <span>阻塞</span>
            <strong>{workflowOutboxSummary.blocked}</strong>
          </div>
          <div>
            <span>死信</span>
            <strong>{workflowOutboxSummary.deadLetter}</strong>
          </div>
          <div>
            <span>可重试</span>
            <strong>{workflowOutboxSummary.retryable}</strong>
          </div>
        </div>
        <div className="workflow-actions">
          <button
            className="primary-action"
            disabled={workflowOutboxSummary.queued === 0}
            onClick={onRunOutboxWorkerBatch}
            type="button"
          >
            运行 Worker 批次
            <RefreshCw size={16} aria-hidden="true" />
          </button>
        </div>
        {workflowOutboxItems.length === 0 ? (
          <p className="body-copy">暂无待执行自动化意图。批准知识素材、立项或生产工单后会进入这里。</p>
        ) : (
          <div className="connector-job-list">
            {workflowOutboxItems.map((item) => {
              const researchTaskId = workflowPayloadString(item.payload.researchTaskId);
              const playbookId = workflowPayloadString(item.payload.playbookId);
              const skillId = workflowPayloadString(item.payload.skillId);

              return (
              <article className="connector-job-row" key={item.id}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{item.summary}</h3>
                      <p>{item.kind} · {item.targetSystem}</p>
                    </div>
                    <Badge tone={item.status === 'succeeded' ? 'positive' : item.status === 'failed' || item.status === 'blocked' || item.status === 'dead_letter' ? 'warn' : 'accent'}>
                      {item.status}
                    </Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>来源 {item.sourceType}</span>
                    <span>对象 {item.sourceId}</span>
                    <span>尝试 {item.attempts}/{item.maxAttempts}</span>
                    <span>创建 {item.createdAt}</span>
                    <span>更新 {item.updatedAt}</span>
                    <span>幂等键 {item.idempotencyKey}</span>
                    <span>下次重试 {item.nextAttemptAt ?? '无'}</span>
                    <span>死信时间 {item.deadLetteredAt ?? '无'}</span>
                    {item.replayedAt && <span>重放 {item.replayedAt}</span>}
                    <span>阻塞原因 {item.blockedReason?.message ?? item.lastErrorMessage ?? '无'}</span>
                    {researchTaskId && <span>调研任务 {researchTaskId}</span>}
                    {playbookId && <span>Playbook {playbookId}</span>}
                    {skillId && <span>技能 {skillId}</span>}
                  </div>
                </div>
                <div className="workflow-actions connector-job-actions">
                  <button
                    className="secondary-action"
                    disabled={item.status !== 'queued'}
                    onClick={() => onOutboxTransition(item.id, 'start')}
                    type="button"
                  >
                    运行
                  </button>
                  <button
                    className="primary-action"
                    disabled={item.status !== 'running' && item.status !== 'queued'}
                    onClick={() => onOutboxTransition(item.id, 'succeed')}
                    type="button"
                  >
                    完成
                  </button>
                  <button
                    className="ghost-action"
                    disabled={item.status !== 'running' && item.status !== 'queued'}
                    onClick={() => onOutboxTransition(item.id, 'fail', '模拟 worker 执行失败')}
                    type="button"
                  >
                    模拟失败
                  </button>
                  <button
                    className="secondary-action"
                    disabled={item.status !== 'failed' && item.status !== 'blocked' && item.status !== 'dead_letter'}
                    onClick={() =>
                      onOutboxTransition(
                        item.id,
                        'retry',
                        item.status === 'dead_letter' ? '人工重放死信任务' : undefined,
                      )
                    }
                    type="button"
                  >
                    {item.status === 'dead_letter' ? '重放' : '重试'}
                  </button>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={Activity} title="Worker 执行记录" detail={`${workflowOutboxWorkerRuns.length} 个批次`} />
        {workflowOutboxWorkerRuns.length === 0 ? (
          <p className="body-copy">暂无 worker 批次记录。运行 Workflow Outbox 批次后会在这里保留逐项回执。</p>
        ) : (
          <div className="connector-job-list">
            {workflowOutboxWorkerRuns.slice(0, 4).map((run) => (
              <article className="connector-job-row" key={run.id}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{run.id}</h3>
                      <p>{run.triggeredBy} · {run.startedAt}</p>
                    </div>
                    <Badge tone={run.status === 'completed' ? 'positive' : run.status === 'idle' ? 'neutral' : 'warn'}>
                      {run.status}
                    </Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>Claim {run.claimedCount ?? run.processedCount}</span>
                    <span>处理 {run.processedCount}</span>
                    <span>成功 {run.succeededCount}</span>
                    <span>失败 {run.failedCount}</span>
                    <span>阻塞 {run.blockedCount}</span>
                    <span>死信 {run.deadLetterCount ?? 0}</span>
                    <span>重试安排 {run.retryScheduledCount ?? 0}</span>
                    <span>Worker {run.workerId ?? run.triggeredBy}</span>
                    <span>心跳 {run.heartbeatAt ?? run.completedAt}</span>
                    <span>Lease {run.leaseExpiresAt ?? '无'}</span>
                    <span>队列 {run.queueDepthAtStart ?? 0} → {run.queueDepthAtEnd ?? 0}</span>
                    <span>完成 {run.completedAt}</span>
                  </div>
                  <div className="connector-job-list">
                    {run.itemResults.map((item) => (
                      <div className="artifact-row" key={`${run.id}-${item.outboxItemId}`}>
                        <span>
                          {item.kind} · {item.sourceType} · {item.idempotencyKey}
                          {item.reasonCode ? ` · ${item.reasonCode}` : ''}
                        </span>
                        <Badge tone={item.status === 'succeeded' ? 'positive' : 'warn'}>{item.status}</Badge>
                      </div>
                    ))}
                  </div>
                  <div className="connector-job-list">
                    {run.auditTrail.slice(0, 5).map((event) => (
                      <div className="artifact-row" key={event.id}>
                        <span>
                          {event.eventType} · {event.message}
                        </span>
                        <Badge>{event.actor}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={Network} title="Connector Worker 运行记录" detail={`${connectorWorkerRuns.length} 个批次`} />
        {connectorWorkerRuns.length === 0 ? (
          <p className="body-copy">暂无 connector worker 批次记录。运行 Postgres connector worker 后会在这里保留项目管理连接器的批次回执。</p>
        ) : (
          <div className="connector-job-list">
            {connectorWorkerRuns.slice(0, 4).map((run) => (
              <article className="connector-job-row" key={run.id}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{run.id}</h3>
                      <p>{run.workerId} · {run.startedAt}</p>
                    </div>
                    <Badge tone={run.status === 'completed' ? 'positive' : run.status === 'idle' ? 'neutral' : 'warn'}>
                      {run.status}
                    </Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>Claim {run.claimedCount}</span>
                    <span>处理 {run.processedCount}</span>
                    <span>成功 {run.succeededCount}</span>
                    <span>失败 {run.failedCount}</span>
                    <span>阻塞 {run.blockedCount}</span>
                    <span>死信 {run.deadLetterCount}</span>
                    <span>重试安排 {run.retryScheduledCount ?? 0}</span>
                    <span>心跳 {run.heartbeatAt ?? run.completedAt}</span>
                    <span>Lease {run.leaseExpiresAt ?? '无'}</span>
                    <span>队列 {run.queueDepthAtStart ?? 0} → {run.queueDepthAtEnd ?? 0}</span>
                  </div>
                  <div className="connector-job-list">
                    {run.jobResults.slice(0, 5).map((item) => (
                      <div className="artifact-row" key={`${run.id}-${item.jobId}`}>
                        <span>
                          {item.targetSystem} · {item.requestId}
                          {item.errorCode ? ` · ${item.errorCode}` : ''}
                        </span>
                        <Badge tone={item.status === 'succeeded' ? 'positive' : item.status === 'queued' || item.status === 'running' ? 'accent' : 'warn'}>{item.status}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={DatabaseZap} title="后端 API 边界" detail={`${backendResourceCatalog.length} 个资源集合`} />
        <p className="body-copy">当前 localStorage snapshot 已拆成真实后端可落库的资源集合；替换为后端时优先保持这些聚合根和命令边界。</p>
        <div className="connector-config-grid">
          {backendResourceCatalog.map((resource) => (
            <article className="connector-config-card" key={resource.key}>
              <div className="connector-config-heading">
                <div>
                  <h3>{resource.collectionName}</h3>
                  <p>{resource.aggregateRoot} · {resource.writeModel}</p>
                </div>
                <Badge tone={resource.writeModel === 'append_only_audit' ? 'accent' : resource.writeModel === 'approval_required' ? 'warn' : 'neutral'}>
                  {resource.count}
                </Badge>
              </div>
              <div className="connector-config-meta">
                <span>父级 {resource.parentKey ?? 'workspace'}</span>
                <span>列表 {resource.endpoints.list}</span>
                <span>详情 {resource.endpoints.detail ?? '无'}</span>
              </div>
              <p>{resource.persistenceNote}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={ShieldCheck} title="连接器配置" detail="实时推送前置条件" />
        <div className="connector-config-grid">
          {definitions.map((definition) => {
            const config = configs[definition.targetSystem];
            const readiness = readinessByTarget[definition.targetSystem];

            return (
              <article className="connector-config-card" key={definition.targetSystem}>
                <div className="connector-config-heading">
                  <div>
                    <h3>{definition.displayName}</h3>
                    <p>{definition.authMode} · {definition.defaultEndpoint}</p>
                  </div>
                  <Badge tone={readiness.status === 'ready' ? 'positive' : readiness.status === 'mock_only' ? 'accent' : 'warn'}>
                    {readiness.status}
                  </Badge>
                </div>
                <div className="connector-config-meta">
                  <span>模式 {config.mode}</span>
                  <span>启用 {config.enabled ? '是' : '否'}</span>
                  <span>缺失 {readiness.missingSecrets.join(' / ') || '无'}</span>
                  <span>校验 {config.lastValidatedAt ?? '未校验'}</span>
                </div>
                <p>{readiness.summary}</p>
                <div className="workflow-actions connector-config-actions">
                  <button
                    className="secondary-action"
                    disabled={readiness.status === 'ready'}
                    onClick={() => onMarkConfigured(definition.targetSystem)}
                    type="button"
                  >
                    标记已配置
                  </button>
                  <button
                    className="ghost-action"
                    disabled={config.mode === 'mock'}
                    onClick={() => onSetMode(definition.targetSystem, 'mock')}
                    type="button"
                  >
                    转模拟
                  </button>
                  <button className="ghost-action" onClick={() => onToggleEnabled(definition.targetSystem)} type="button">
                    {config.enabled ? '停用' : '启用'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={ListChecks} title="作业列表" detail={statusFilter === 'all' ? '全部状态' : statusFilter} />
        <div className="segmented" role="group" aria-label="连接器作业状态筛选">
          {connectorJobStatusOptions.map((option) => (
            <button
              className={statusFilter === option.key ? 'segment active' : 'segment'}
              key={option.key}
              onClick={() => onStatusFilterChange(option.key)}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>

        {!hasJobs && (
          <div className="empty-state">
            <strong>暂无连接器作业</strong>
            <p>先在项目交接中把交接包加入目标项目系统队列。</p>
            <button className="primary-action" onClick={onOpenPipeline} type="button">
              打开项目交接
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        {hasJobs && records.length === 0 && <p className="notice-text">当前筛选下没有作业。</p>}

        {records.length > 0 && (
          <div className="connector-job-list">
            {records.map((record) => {
              const { job, request } = record;
              const readiness = readinessByTarget[job.targetSystem];
              const canRun = job.status === 'queued' && readiness.canRunLive;
              const canSimulate = job.status === 'queued' && readiness.canRunMock;
              const canRetry = job.status === 'failed' && job.retryable;
              const canReplay = job.status === 'blocked' || job.status === 'dead_letter';
              const projectName = request?.body.project.name ?? job.adapterPayloadId;
              const targetName = request?.body.displayName ?? job.targetSystem;

              return (
                <article className="connector-job-row" key={record.key}>
                  <div className="connector-job-main">
                    <div className="connector-job-heading">
                      <div>
                        <h3>{projectName}</h3>
                        <p>{targetName} · {job.idempotencyKey}</p>
                      </div>
                      <Badge tone={connectorJobTone[job.status]}>{job.status}</Badge>
                    </div>
                    <div className="connector-job-meta">
                      <span>尝试 {job.attempt}/{job.maxAttempts}</span>
                      <span>请求 {job.requestId}</span>
                      <span>更新 {job.updatedAt}</span>
                      <span>配置 {readiness.status}</span>
                      <span>下次运行 {job.nextRunAt ?? '无'}</span>
                      {job.replayedAt && <span>重放 {job.replayedAt}</span>}
                      <span>外部项目 {job.receipt?.externalProjectId ?? '待生成'}</span>
                      <span>错误 {job.lastErrorMessage ?? '无'}</span>
                    </div>
                  </div>
                  <div className="workflow-actions connector-job-actions">
                    <button className="secondary-action" disabled={!canRun} onClick={() => onRunJob(record.key)} type="button">
                      {readiness.canRunLive ? '运行' : '配置后运行'}
                    </button>
                    <button className="ghost-action" disabled={!canSimulate} onClick={() => onFailJob(record.key)} type="button">
                      模拟失败
                    </button>
                    <button className="secondary-action" disabled={!canRetry && !canReplay} onClick={() => onRetryJob(record.key)} type="button">
                      {canReplay ? '重放' : '重试'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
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
