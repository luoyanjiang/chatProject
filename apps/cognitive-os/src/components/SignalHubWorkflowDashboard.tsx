import { AlertTriangle, Copy, ExternalLink, LayoutDashboard, PauseCircle, Search, Workflow, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildChannelWorkflowExecutionGovernanceSummary,
  buildChannelWorkflowManagerDecision,
  buildChannelWorkflowScopeGovernanceSummary,
} from '../domain/channelWorkflowDrafts';
import type {
  AuditEvent,
  ChannelMember,
  ChannelWorkflowDraft,
  ChannelWorkflowRun,
} from '../domain/types';
import type {
  WorkflowGenerationCandidate,
  WorkflowGenerationRiskSummary,
  WorkflowGenerationValidationIssue,
} from '../domain/workflowGeneration';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';

type WorkflowDashboardStatusFilter =
  | 'all'
  | 'draft'
  | 'published'
  | 'disabled'
  | 'failed'
  | 'waiting_external_receipt';

type WorkflowDashboardCandidate = WorkflowGenerationCandidate & {
  riskSummary?: WorkflowGenerationRiskSummary;
  validationIssues?: WorkflowGenerationValidationIssue[];
};

interface SignalHubWorkflowDashboardProps {
  auditEvents?: AuditEvent[];
  channelMembers?: ChannelMember[];
  currentActorId?: string;
  workflowDrafts?: ChannelWorkflowDraft[];
  workflowOutboxItems?: WorkflowOutboxItem[];
  workflowRuns?: ChannelWorkflowRun[];
  onDisableWorkflow?: (draft: ChannelWorkflowDraft) => Promise<void> | void;
  onOpenBuilder?: (draft?: ChannelWorkflowDraft | WorkflowDashboardCandidate) => void;
  onOpenRunActivity?: (runId?: string) => void;
}

const dashboardStatusLabels: Record<WorkflowDashboardStatusFilter | 'archived', string> = {
  all: '全部',
  archived: '已归档',
  disabled: '已禁用',
  draft: '草稿',
  failed: '运行失败',
  published: '已发布',
  waiting_external_receipt: '等待外部回执',
};

const dashboardRunStatusLabels: Record<ChannelWorkflowRun['status'], string> = {
  awaiting_user_action: '等待人工操作',
  canceled: '已取消',
  complete: '完成',
  in_progress: '运行中',
  workflow_error: '工作流错误',
};

const dashboardStatusFilters: Array<{ label: string; value: WorkflowDashboardStatusFilter }> = [
  { label: dashboardStatusLabels.all, value: 'all' },
  { label: dashboardStatusLabels.draft, value: 'draft' },
  { label: dashboardStatusLabels.published, value: 'published' },
  { label: dashboardStatusLabels.disabled, value: 'disabled' },
  { label: dashboardStatusLabels.failed, value: 'failed' },
  { label: dashboardStatusLabels.waiting_external_receipt, value: 'waiting_external_receipt' },
];

const isObjectRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const isWorkflowDashboardCandidate = (value: unknown): value is WorkflowDashboardCandidate => {
  if (!isObjectRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    typeof value.modelRunId === 'string' &&
    typeof value.prompt === 'string' &&
    typeof value.title === 'string' &&
    typeof value.trigger === 'string' &&
    isStringArray(value.sourceRefs) &&
    isStringArray(value.steps)
  );
};

const getCandidateRiskLevel = (candidate: WorkflowDashboardCandidate) =>
  candidate.riskSummary?.highestRiskLevel ?? 'L0';

const getDraftStatusLabel = (draft: ChannelWorkflowDraft, isLocallyDisabled: boolean) => {
  if (isLocallyDisabled) {
    return dashboardStatusLabels.disabled;
  }

  if (draft.approval?.status === 'pending') {
    return '待审批';
  }

  return dashboardStatusLabels[draft.status] ?? draft.status;
};

const isWorkflowDraftActive = (draft: ChannelWorkflowDraft) =>
  draft.status === 'published' && draft.approval?.status !== 'pending' && draft.approval?.status !== 'rejected';

const getRecentRunForDraft = (draft: ChannelWorkflowDraft, runs: ChannelWorkflowRun[]) =>
  runs
    .filter((run) => run.draftId === draft.id)
    .sort((left, right) => right.startedAt.localeCompare(left.startedAt))[0];

const getFailedRunForDraft = (draft: ChannelWorkflowDraft, runs: ChannelWorkflowRun[]) =>
  runs.find((run) => run.draftId === draft.id && run.status === 'workflow_error');

const isRunWaitingForExternalReceipt = (run: ChannelWorkflowRun, outboxItems: WorkflowOutboxItem[]) =>
  run.stepResults.some((step) => step.status === 'waiting_external_receipt') ||
  outboxItems.some(
    (item) =>
      item.sourceType === 'ChannelWorkflowRun' &&
      item.sourceId === run.id &&
      item.status !== 'succeeded' &&
      item.status !== 'dead_letter',
  );

const getWaitingRunForDraft = (
  draft: ChannelWorkflowDraft,
  runs: ChannelWorkflowRun[],
  outboxItems: WorkflowOutboxItem[],
) => runs.find((run) => run.draftId === draft.id && isRunWaitingForExternalReceipt(run, outboxItems));

const getPromptExcerpt = (prompt: string) => (prompt.length > 72 ? `${prompt.slice(0, 72)}...` : prompt);

export function SignalHubWorkflowDashboard({
  auditEvents = [],
  channelMembers = [],
  currentActorId,
  workflowDrafts = [],
  workflowOutboxItems = [],
  workflowRuns = [],
  onDisableWorkflow,
  onOpenBuilder,
  onOpenRunActivity,
}: SignalHubWorkflowDashboardProps) {
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [triggerFilter, setTriggerFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<WorkflowDashboardStatusFilter>('all');
  const [actionStatus, setActionStatus] = useState('');
  const [disabledDraftIds, setDisabledDraftIds] = useState<Set<string>>(() => new Set());
  const [disablingDraftId, setDisablingDraftId] = useState<string | null>(null);
  const [selectedFailedRun, setSelectedFailedRun] = useState<ChannelWorkflowRun | null>(null);

  const memberNamesById = useMemo(
    () => new Map(channelMembers.map((member) => [member.id, member.name])),
    [channelMembers],
  );
  const currentActor = useMemo(
    () =>
      (currentActorId ? channelMembers.find((member) => member.id === currentActorId) : undefined) ??
      channelMembers.find((member) => member.kind === 'human'),
    [channelMembers, currentActorId],
  );
  const ownerOptions = useMemo(() => {
    const actorIds = Array.from(new Set(workflowDrafts.map((draft) => draft.actorId))).sort((left, right) =>
      (memberNamesById.get(left) ?? left).localeCompare(memberNamesById.get(right) ?? right),
    );

    return actorIds.map((actorId) => ({
      label: memberNamesById.get(actorId) ?? actorId,
      value: actorId,
    }));
  }, [memberNamesById, workflowDrafts]);
  const triggerOptions = useMemo(
    () => Array.from(new Set(workflowDrafts.map((draft) => draft.trigger))).sort(),
    [workflowDrafts],
  );
  const generatedCandidates = useMemo(
    () =>
      auditEvents
        .filter((event) => event.action === 'channel_workflow.generation_candidate_created')
        .map((event) => event.metadata?.candidate)
        .filter(isWorkflowDashboardCandidate),
    [auditEvents],
  );
  const filteredDrafts = useMemo(
    () =>
      workflowDrafts.filter((draft) => {
        const failedRun = getFailedRunForDraft(draft, workflowRuns);
        const waitingRun = getWaitingRunForDraft(draft, workflowRuns, workflowOutboxItems);
        const locallyDisabled = disabledDraftIds.has(draft.id);
        const effectiveDraftStatus = locallyDisabled ? 'disabled' : draft.status;
        const matchesOwner = ownerFilter === 'all' || draft.actorId === ownerFilter;
        const matchesTrigger = triggerFilter === 'all' || draft.trigger === triggerFilter;
        const matchesStatus =
          statusFilter === 'all' ||
          (statusFilter === 'failed' && Boolean(failedRun)) ||
          (statusFilter === 'waiting_external_receipt' && Boolean(waitingRun)) ||
          effectiveDraftStatus === statusFilter;

        return matchesOwner && matchesTrigger && matchesStatus;
      }),
    [disabledDraftIds, ownerFilter, statusFilter, triggerFilter, workflowDrafts, workflowOutboxItems, workflowRuns],
  );
  const recentRuns = useMemo(
    () => [...workflowRuns].sort((left, right) => right.startedAt.localeCompare(left.startedAt)).slice(0, 5),
    [workflowRuns],
  );

  const handleDisableDraft = (draft: ChannelWorkflowDraft) => {
    const managerDecision = buildChannelWorkflowManagerDecision({
      actor: currentActor,
      channelMembers,
      draft,
    });

    if (!managerDecision.allowed) {
      setActionStatus(managerDecision.reason);
      return;
    }

    setDisablingDraftId(draft.id);
    setActionStatus(`正在禁用 ${draft.title}`);
    Promise.resolve(onDisableWorkflow?.(draft))
      .then(() => {
        setDisabledDraftIds((current) => new Set(current).add(draft.id));
        setActionStatus(`${draft.title} 已禁用`);
      })
      .catch(() => setActionStatus(`${draft.title} 禁用失败，请稍后重试`))
      .finally(() => setDisablingDraftId(null));
  };

  const handleDuplicateDraft = (draft: ChannelWorkflowDraft) => {
    setActionStatus(`${draft.title} 已加入复制队列`);
    onOpenBuilder?.(draft);
  };

  return (
    <div className="slack-workflow-builder-canvas">
      <section className="slack-workflow-builder-card slack-workflow-dashboard-card" aria-label="工作流程仪表盘">
        <div className="slack-workflow-builder-card-heading">
          <span>Dashboard</span>
          <h2>工作流程仪表盘</h2>
        </div>
        <div className="slack-workflow-activity-summary">
          <div>
            <strong>{workflowDrafts.length}</strong>
            <span>已保存工作流</span>
          </div>
          <div>
            <strong>{workflowRuns.filter((run) => run.status === 'workflow_error').length}</strong>
            <span>最近失败</span>
          </div>
          <div>
            <strong>{generatedCandidates.length}</strong>
            <span>生成候选</span>
          </div>
        </div>
        <div className="slack-workflow-dashboard-filters">
          <label className="slack-workflow-form-field">
            <span>负责人</span>
            <select aria-label="负责人" onChange={(event) => setOwnerFilter(event.target.value)} value={ownerFilter}>
              <option value="all">全部负责人</option>
              {ownerOptions.map((owner) => (
                <option key={owner.value} value={owner.value}>
                  {owner.label}
                </option>
              ))}
            </select>
          </label>
          <label className="slack-workflow-form-field">
            <span>触发器</span>
            <select aria-label="触发器" onChange={(event) => setTriggerFilter(event.target.value)} value={triggerFilter}>
              <option value="all">全部触发器</option>
              {triggerOptions.map((trigger) => (
                <option key={trigger} value={trigger}>
                  {trigger}
                </option>
              ))}
            </select>
          </label>
          <label className="slack-workflow-form-field">
            <span>状态</span>
            <select
              aria-label="状态"
              onChange={(event) => setStatusFilter(event.target.value as WorkflowDashboardStatusFilter)}
              value={statusFilter}
            >
              {dashboardStatusFilters.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <section className="slack-workflow-dashboard-section" aria-label="已保存工作流">
          <div className="slack-workflow-dashboard-section-heading">
            <h3>已保存工作流</h3>
            <span>{filteredDrafts.length} 个匹配</span>
          </div>
          <div className="slack-workflow-activity-list">
            {filteredDrafts.length > 0 ? (
              filteredDrafts.map((draft) => {
                const failedRun = getFailedRunForDraft(draft, workflowRuns);
                const waitingRun = getWaitingRunForDraft(draft, workflowRuns, workflowOutboxItems);
                const recentRun = getRecentRunForDraft(draft, workflowRuns);
                const isLocallyDisabled = disabledDraftIds.has(draft.id);
                const scopeGovernanceSummary = buildChannelWorkflowScopeGovernanceSummary(draft);
                const executionGovernanceSummary = buildChannelWorkflowExecutionGovernanceSummary({
                  channelMembers,
                  draft,
                });
                const managerDecision = buildChannelWorkflowManagerDecision({
                  actor: currentActor,
                  channelMembers,
                  draft,
                });

                return (
                  <article className="slack-workflow-activity-row" key={draft.id}>
                    <div className="slack-workflow-activity-row-main">
                      <span className={`slack-workflow-run-status ${failedRun ? 'workflow_error' : 'complete'}`}>
                        {getDraftStatusLabel(draft, isLocallyDisabled)}
                      </span>
                      <h3>{draft.title}</h3>
                      <p>
                        {draft.trigger} · {memberNamesById.get(draft.actorId) ?? draft.actorId} · {draft.updatedAt}
                      </p>
                      <div className="slack-workflow-agent-activity" aria-label={`${draft.title} 治理范围摘要`}>
                        <div className="slack-workflow-agent-card">
                          <span>执行</span>
                          <strong>执行：{scopeGovernanceSummary.effectScopeLabel}</strong>
                          <small>{scopeGovernanceSummary.runStateLabel}</small>
                        </div>
                        <div className="slack-workflow-agent-card">
                          <span>执行人</span>
                          <strong>执行人：{executionGovernanceSummary.workflowExecutionLabel}</strong>
                          <small>未指定时按分享范围执行</small>
                        </div>
                        <div className="slack-workflow-agent-card">
                          <span>步骤执行</span>
                          <strong>步骤执行：{executionGovernanceSummary.stepExecutionLabel}</strong>
                          <small>步骤级设置优先于工作流默认执行人</small>
                        </div>
                        <div className="slack-workflow-agent-card">
                          <span>读取</span>
                          <strong>读取：{scopeGovernanceSummary.readScopeLabel}</strong>
                          <small>按成员访问权限过滤</small>
                        </div>
                        <div className="slack-workflow-agent-card">
                          <span>审批</span>
                          <strong>审批：{scopeGovernanceSummary.approvalLabel}</strong>
                          <small>{draft.scope?.label ?? '当前频道工作流'}</small>
                        </div>
                      </div>
                      {failedRun?.failureReason ? (
                        <p className="slack-workflow-run-error">{failedRun.failureReason}</p>
                      ) : null}
                      {waitingRun ? <p>等待外部回执：{waitingRun.id}</p> : null}
                      <div className="slack-workflow-run-steps" aria-label={`${draft.title} 步骤`}>
                        {draft.steps.map((step, index) => (
                          <span className="slack-workflow-run-step complete" key={`${draft.id}-${step}-${index}`}>
                            <span>
                              {index + 1}. {step}
                            </span>
                            <small>{recentRun ? dashboardRunStatusLabels[recentRun.status] : '未运行'}</small>
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="slack-workflow-activity-row-side">
                      <span>{recentRun ? `最近运行 ${recentRun.startedAt}` : '暂无运行'}</span>
                      <span>{managerDecision.reason}</span>
                      {isWorkflowDraftActive(draft) && !isLocallyDisabled && managerDecision.allowed ? (
                        <button
                          className="ghost-action compact-action"
                          disabled={disablingDraftId === draft.id}
                          onClick={() => handleDisableDraft(draft)}
                          type="button"
                        >
                          <PauseCircle size={14} aria-hidden="true" />
                          禁用 {draft.title}
                        </button>
                      ) : null}
                      <button className="ghost-action compact-action" onClick={() => handleDuplicateDraft(draft)} type="button">
                        <Copy size={14} aria-hidden="true" />
                        复制 {draft.title}
                      </button>
                      <button className="ghost-action compact-action" onClick={() => onOpenBuilder?.(draft)} type="button">
                        <Workflow size={14} aria-hidden="true" />
                        打开构建器 {draft.title}
                      </button>
                      <button
                        className="ghost-action compact-action"
                        onClick={() => onOpenRunActivity?.(recentRun?.id)}
                        type="button"
                      >
                        <Search size={14} aria-hidden="true" />
                        查看运行 {draft.title}
                      </button>
                      {failedRun ? (
                        <button
                          className="primary-action compact"
                          onClick={() => setSelectedFailedRun(failedRun)}
                          type="button"
                        >
                          <AlertTriangle size={14} aria-hidden="true" />
                          查看修复 {draft.title}
                        </button>
                      ) : null}
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="slack-workflow-activity-empty">
                <LayoutDashboard size={18} aria-hidden="true" />
                <strong>暂无匹配的工作流</strong>
                <span>调整负责人、触发器或状态筛选。</span>
              </div>
            )}
          </div>
        </section>

        <section className="slack-workflow-dashboard-section" aria-label="生成候选草稿">
          <div className="slack-workflow-dashboard-section-heading">
            <h3>生成候选草稿</h3>
            <span>{generatedCandidates.length} 个候选</span>
          </div>
          <div className="slack-workflow-activity-list">
            {generatedCandidates.length > 0 ? (
              generatedCandidates.map((candidate) => (
                <article className="slack-workflow-activity-row" key={candidate.id}>
                  <div className="slack-workflow-activity-row-main">
                    <span className="slack-workflow-run-status in_progress">风险 {getCandidateRiskLevel(candidate)}</span>
                    <h3>{candidate.title}</h3>
                    <p>{getPromptExcerpt(candidate.prompt)}</p>
                    <div className="slack-workflow-agent-activity">
                      <div className="slack-workflow-agent-card">
                        <span>Model run</span>
                        <strong>{candidate.modelRunId}</strong>
                        <small>{candidate.trigger}</small>
                      </div>
                      <div className="slack-workflow-agent-card">
                        <span>Validation</span>
                        <strong>校验问题 {candidate.validationIssues?.length ?? 0}</strong>
                        <small>来源 {candidate.sourceRefs.join('、')}</small>
                      </div>
                    </div>
                  </div>
                  <div className="slack-workflow-activity-row-side">
                    <span>{candidate.steps.length} 个步骤</span>
                    <button className="ghost-action compact-action" onClick={() => onOpenBuilder?.(candidate)} type="button">
                      <ExternalLink size={14} aria-hidden="true" />
                      打开候选 {candidate.title}
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <div className="slack-workflow-activity-empty">
                <LayoutDashboard size={18} aria-hidden="true" />
                <strong>暂无生成候选</strong>
                <span>AI 生成工作流后，会先作为候选草稿出现在这里。</span>
              </div>
            )}
          </div>
        </section>

        <section className="slack-workflow-dashboard-section" aria-label="最近运行">
          <div className="slack-workflow-dashboard-section-heading">
            <h3>最近运行</h3>
            <span>{recentRuns.length} 条记录</span>
          </div>
          <div className="slack-workflow-activity-list">
            {recentRuns.map((run) => (
              <article className="slack-workflow-activity-row" key={run.id}>
                <div className="slack-workflow-activity-row-main">
                  <span className={`slack-workflow-run-status ${run.status}`}>
                    状态：{dashboardRunStatusLabels[run.status]}
                  </span>
                  <h3>{run.title}</h3>
                  <p>
                    {run.trigger} · {run.startedAt}
                  </p>
                  {run.failureReason ? <p className="slack-workflow-run-error">{run.failureReason}</p> : null}
                </div>
                <div className="slack-workflow-activity-row-side">
                  <span>{run.retryAvailable ? '可重试' : '无需重试'}</span>
                  <button className="ghost-action compact-action" onClick={() => onOpenRunActivity?.(run.id)} type="button">
                    <Search size={14} aria-hidden="true" />
                    查看运行 {run.title}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {actionStatus ? <p className="channel-tool-draft-status">{actionStatus}</p> : null}
      </section>

      {selectedFailedRun ? (
        <div className="slack-workflow-modal-backdrop" role="presentation">
          <section
            aria-label="工作流修复建议"
            aria-modal="true"
            className="slack-workflow-picker-modal"
            role="dialog"
          >
            <header className="slack-workflow-picker-header">
              <div>
                <span>Remediation</span>
                <h2>工作流修复建议</h2>
                <p>{selectedFailedRun.title}</p>
              </div>
              <button
                aria-label="关闭工作流修复建议"
                className="icon-button"
                onClick={() => setSelectedFailedRun(null)}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="slack-workflow-detail-body">
              <section className="slack-workflow-detail-card">
                <span>失败原因</span>
                <strong>{selectedFailedRun.failureReason ?? '未记录失败原因'}</strong>
                <p>{selectedFailedRun.id}</p>
              </section>
              <section className="slack-workflow-detail-card">
                <span>建议动作</span>
                <p>检查外部回执、确认权限和目标系统状态，再从活动日志重试或继续人工处理。</p>
              </section>
            </div>
            <footer className="slack-workflow-detail-footer">
              <button
                className="ghost-action compact-action"
                onClick={() => setSelectedFailedRun(null)}
                type="button"
              >
                关闭
              </button>
              <button
                className="primary-action compact"
                onClick={() => {
                  const runId = selectedFailedRun.id;
                  setSelectedFailedRun(null);
                  onOpenRunActivity?.(runId);
                }}
                type="button"
              >
                打开活动日志
              </button>
            </footer>
          </section>
        </div>
      ) : null}
    </div>
  );
}
