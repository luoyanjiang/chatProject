import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  LayoutDashboard,
  PauseCircle,
  Search,
  ShieldCheck,
  Workflow,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildChannelWorkflowExecutionGovernanceSummary,
  buildChannelWorkflowManagerDecision,
  buildChannelWorkflowManagerSummary,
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
  | 'pending_approval'
  | 'waiting_external_receipt';
type WorkflowDashboardVisibilityFilter = 'all' | 'channel' | 'private' | 'workspace';

type WorkflowDashboardCandidate = WorkflowGenerationCandidate & {
  riskSummary?: WorkflowGenerationRiskSummary;
  validationIssues?: WorkflowGenerationValidationIssue[];
};
type WorkflowDashboardOpenMode = 'duplicate' | 'edit';
type WorkflowDashboardSelection =
  | { id: string; kind: 'candidate' }
  | { id: string; kind: 'draft' }
  | { id: string; kind: 'run' };

interface SignalHubWorkflowDashboardProps {
  auditEvents?: AuditEvent[];
  channelMembers?: ChannelMember[];
  currentActorId?: string;
  workflowDrafts?: ChannelWorkflowDraft[];
  workflowOutboxItems?: WorkflowOutboxItem[];
  workflowRuns?: ChannelWorkflowRun[];
  onDisableWorkflow?: (draft: ChannelWorkflowDraft) => Promise<void> | void;
  onOpenBuilder?: (draft?: ChannelWorkflowDraft | WorkflowDashboardCandidate, mode?: WorkflowDashboardOpenMode) => void;
  onOpenRunActivity?: (runId?: string) => void;
}

const dashboardStatusLabels: Record<WorkflowDashboardStatusFilter | 'archived', string> = {
  all: '全部',
  archived: '已归档',
  disabled: '已禁用',
  draft: '草稿',
  failed: '运行失败',
  pending_approval: '待审批',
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
  { label: dashboardStatusLabels.pending_approval, value: 'pending_approval' },
  { label: dashboardStatusLabels.failed, value: 'failed' },
  { label: dashboardStatusLabels.waiting_external_receipt, value: 'waiting_external_receipt' },
];
const dashboardVisibilityFilters: Array<{ label: string; value: WorkflowDashboardVisibilityFilter }> = [
  { label: '全部可见范围', value: 'all' },
  { label: '个人私有', value: 'private' },
  { label: '频道内', value: 'channel' },
  { label: '工作区公开', value: 'workspace' },
];

const dashboardApprovalStatusLabels: Record<NonNullable<ChannelWorkflowDraft['approval']>['status'], string> = {
  approved: '已批准',
  not_required: '不需要审批',
  pending: '待审批',
  rejected: '已拒绝',
};

const dashboardApprovalRoleLabels: Record<NonNullable<ChannelWorkflowDraft['approval']>['requiredApproverRole'], string> =
  {
    channel_admin: '频道管理员',
    self: '作者本人',
    super_admin: '超级管理员',
  };
const workflowVersionFieldLabels: Record<string, string> = {
  approval: '发布审批',
  executionPermissions: '执行权限',
  schedule: '时间表',
  scope: '治理范围',
  sourceRefs: '来源引用',
  stepDetails: '步骤配置',
  steps: '步骤列表',
  template: '模板来源',
  testRunSummary: '测试运行',
  trigger: '触发器',
};

const getWorkflowVersionFieldLabel = (field: string) => workflowVersionFieldLabels[field] ?? field;
const formatWorkflowVersionDelta = (value: number) => (value > 0 ? `+${value}` : String(value));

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

const getDraftVisibilityForDashboard = (draft: ChannelWorkflowDraft): WorkflowDashboardVisibilityFilter =>
  draft.scope?.visibility ?? 'channel';

const getPromptExcerpt = (prompt: string) => (prompt.length > 72 ? `${prompt.slice(0, 72)}...` : prompt);

const getWorkflowApprovalOwnerLabel = (draft: ChannelWorkflowDraft, channelMembers: ChannelMember[]) => {
  const approvalRole = draft.approval?.requiredApproverRole ?? draft.scope?.requiredApproverRole ?? 'channel_admin';

  if (approvalRole === 'self') {
    return '作者本人';
  }

  if (approvalRole === 'super_admin') {
    return '超级管理员';
  }

  const adminNames = channelMembers.filter((member) => member.isAdmin).map((member) => member.name);

  return adminNames.length > 0 ? adminNames.join('、') : '频道管理员';
};

const getWorkflowApprovalStatusLabel = (draft: ChannelWorkflowDraft) => {
  const approval = draft.approval;

  if (!approval) {
    return draft.scope?.approvalRequired ? '待审批' : '不需要审批';
  }

  return dashboardApprovalStatusLabels[approval.status];
};

const getWorkflowApprovalRoleLabel = (draft: ChannelWorkflowDraft) =>
  dashboardApprovalRoleLabels[draft.approval?.requiredApproverRole ?? draft.scope?.requiredApproverRole ?? 'channel_admin'];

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
  const [visibilityFilter, setVisibilityFilter] = useState<WorkflowDashboardVisibilityFilter>('all');
  const [actionStatus, setActionStatus] = useState('');
  const [disabledDraftIds, setDisabledDraftIds] = useState<Set<string>>(() => new Set());
  const [disablingDraftId, setDisablingDraftId] = useState<string | null>(null);
  const [selectedDashboardItem, setSelectedDashboardItem] = useState<WorkflowDashboardSelection | null>(null);
  const [selectedFailedRun, setSelectedFailedRun] = useState<ChannelWorkflowRun | null>(null);
  const [expandedVersionDraftId, setExpandedVersionDraftId] = useState<string | null>(null);
  const workflowRemediationChecklist = selectedFailedRun
    ? [
        {
          detail: selectedFailedRun.failureReason ?? '未记录失败原因',
          title: '失败原因已定位',
        },
        {
          detail: '确认 connector 回执、目标系统权限和字段映射后再处理。',
          title: '检查外部回执与权限',
        },
        {
          detail: '活动日志保留 run id、步骤状态和可重试入口。',
          title: '从活动日志重试或继续人工处理',
        },
      ]
    : [];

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
  const pendingApprovalDrafts = useMemo(
    () => workflowDrafts.filter((draft) => draft.approval?.status === 'pending'),
    [workflowDrafts],
  );
  const failedRuns = useMemo(
    () => workflowRuns.filter((run) => run.status === 'workflow_error'),
    [workflowRuns],
  );
  const waitingExternalRuns = useMemo(
    () => workflowRuns.filter((run) => isRunWaitingForExternalReceipt(run, workflowOutboxItems)),
    [workflowOutboxItems, workflowRuns],
  );
  const candidatesNeedingReview = useMemo(
    () =>
      generatedCandidates.filter(
        (candidate) =>
          candidate.riskSummary?.requiresHumanReview ||
          (candidate.validationIssues?.length ?? 0) > 0 ||
          candidate.riskSummary?.highestRiskLevel === 'L2' ||
          candidate.riskSummary?.highestRiskLevel === 'L3' ||
          candidate.riskSummary?.highestRiskLevel === 'L4',
      ),
    [generatedCandidates],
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
        const matchesVisibility =
          visibilityFilter === 'all' || getDraftVisibilityForDashboard(draft) === visibilityFilter;
        const matchesStatus =
          statusFilter === 'all' ||
          (statusFilter === 'failed' && Boolean(failedRun)) ||
          (statusFilter === 'pending_approval' && draft.approval?.status === 'pending') ||
          (statusFilter === 'waiting_external_receipt' && Boolean(waitingRun)) ||
          effectiveDraftStatus === statusFilter;

        return matchesOwner && matchesTrigger && matchesStatus && matchesVisibility;
      }),
    [
      disabledDraftIds,
      ownerFilter,
      statusFilter,
      triggerFilter,
      visibilityFilter,
      workflowDrafts,
      workflowOutboxItems,
      workflowRuns,
    ],
  );
  const selectedOwnerFilterLabel = ownerOptions.find((owner) => owner.value === ownerFilter)?.label ?? ownerFilter;
  const selectedVisibilityFilterLabel =
    dashboardVisibilityFilters.find((filter) => filter.value === visibilityFilter)?.label ?? visibilityFilter;
  const isDashboardFilterActive =
    ownerFilter !== 'all' || triggerFilter !== 'all' || statusFilter !== 'all' || visibilityFilter !== 'all';
  const dashboardFilterSummaryParts = [
    ...(ownerFilter !== 'all' ? [selectedOwnerFilterLabel] : []),
    ...(triggerFilter !== 'all' ? [triggerFilter] : []),
    ...(statusFilter !== 'all' ? [dashboardStatusLabels[statusFilter]] : []),
    ...(visibilityFilter !== 'all' ? [selectedVisibilityFilterLabel] : []),
  ];
  const recentRuns = useMemo(
    () => [...workflowRuns].sort((left, right) => right.startedAt.localeCompare(left.startedAt)).slice(0, 5),
    [workflowRuns],
  );
  const activeDashboardSelection =
    selectedDashboardItem?.kind === 'draft'
      ? filteredDrafts.find((draft) => draft.id === selectedDashboardItem.id)
        ? selectedDashboardItem
        : null
      : selectedDashboardItem?.kind === 'candidate'
        ? generatedCandidates.find((candidate) => candidate.id === selectedDashboardItem.id)
          ? selectedDashboardItem
          : null
        : selectedDashboardItem?.kind === 'run'
          ? recentRuns.find((run) => run.id === selectedDashboardItem.id)
            ? selectedDashboardItem
            : null
          : null;
  const fallbackDashboardSelection: WorkflowDashboardSelection | null = filteredDrafts[0]
    ? { id: filteredDrafts[0].id, kind: 'draft' }
    : generatedCandidates[0]
      ? { id: generatedCandidates[0].id, kind: 'candidate' }
      : recentRuns[0]
        ? { id: recentRuns[0].id, kind: 'run' }
        : null;
  const resolvedDashboardSelection = activeDashboardSelection ?? fallbackDashboardSelection;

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
    onOpenBuilder?.(draft, 'duplicate');
  };

  const toggleWorkflowVersionDetails = (draftId: string) => {
    setExpandedVersionDraftId((current) => (current === draftId ? null : draftId));
  };

  const resetWorkflowDashboardFilters = () => {
    setOwnerFilter('all');
    setTriggerFilter('all');
    setStatusFilter('all');
    setVisibilityFilter('all');
    setSelectedDashboardItem(null);
    setSelectedFailedRun(null);
  };

  const renderDashboardOperatorPanel = () => {
    if (!resolvedDashboardSelection) {
      return (
        <aside className="slack-workflow-operator-panel" aria-label="Workflow 运营详情">
          <div className="slack-workflow-operator-empty">
            <LayoutDashboard size={18} aria-hidden="true" />
            <strong>选择一个工作流场景</strong>
            <span>从左侧列表进入治理、运行和 AI 候选详情。</span>
          </div>
        </aside>
      );
    }

    if (resolvedDashboardSelection.kind === 'draft') {
      const draft = filteredDrafts.find((item) => item.id === resolvedDashboardSelection.id);

      if (!draft) {
        return null;
      }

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
      const managerSummary = buildChannelWorkflowManagerSummary({
        channelMembers,
        draft,
      });
      const approvalStatusLabel = getWorkflowApprovalStatusLabel(draft);
      const approvalRoleLabel = getWorkflowApprovalRoleLabel(draft);
      const approvalOwnerLabel = getWorkflowApprovalOwnerLabel(draft, channelMembers);
      const isVersionDetailsOpen = expandedVersionDraftId === draft.id;

      return (
        <aside className="slack-workflow-operator-panel" aria-label="Workflow 运营详情">
          <div className="slack-workflow-operator-header">
            <span className={`slack-workflow-run-status ${failedRun ? 'workflow_error' : 'complete'}`}>
              {getDraftStatusLabel(draft, isLocallyDisabled)}
            </span>
            <h3>{draft.title}</h3>
            <p>
              {draft.trigger} · {memberNamesById.get(draft.actorId) ?? draft.actorId} · {draft.updatedAt}
            </p>
          </div>
          <div className="slack-workflow-operator-actions">
            <button className="ghost-action compact-action" onClick={() => onOpenBuilder?.(draft, 'edit')} type="button">
              <Workflow size={14} aria-hidden="true" />
              打开构建器
            </button>
            <button className="ghost-action compact-action" onClick={() => handleDuplicateDraft(draft)} type="button">
              <Copy size={14} aria-hidden="true" />
              复制到构建器
            </button>
            {recentRun ? (
              <button
                className="ghost-action compact-action"
                onClick={() => onOpenRunActivity?.(recentRun.id)}
                type="button"
              >
                <Search size={14} aria-hidden="true" />
                查看最近运行
              </button>
            ) : null}
            {failedRun ? (
              <button className="primary-action compact" onClick={() => setSelectedFailedRun(failedRun)} type="button">
                <AlertTriangle size={14} aria-hidden="true" />
                查看修复建议
              </button>
            ) : null}
            {isWorkflowDraftActive(draft) && !isLocallyDisabled ? (
              managerDecision.allowed ? (
                <button
                  className="ghost-action compact-action"
                  disabled={disablingDraftId === draft.id}
                  onClick={() => handleDisableDraft(draft)}
                  type="button"
                >
                  <PauseCircle size={14} aria-hidden="true" />
                  禁用工作流
                </button>
              ) : (
                <button
                  aria-label="禁用工作流（无权限）"
                  className="ghost-action compact-action"
                  disabled
                  title={managerDecision.reason}
                  type="button"
                >
                  <PauseCircle size={14} aria-hidden="true" />
                  禁用工作流
                </button>
              )
            ) : null}
          </div>
          <section className="slack-workflow-operator-section">
            <div className="slack-workflow-operator-section-heading">
              <h4>构建成熟度</h4>
              <span>Managers</span>
            </div>
            <div className="slack-workflow-operator-grid">
              {draft.template ? (
                <div className="slack-workflow-agent-card">
                  <span>模板来源</span>
                  <strong>{draft.template.id}</strong>
                  <small>{draft.template.sourceRef}</small>
                </div>
              ) : null}
              {draft.testRunSummary ? (
                <div className="slack-workflow-agent-card">
                  <span>测试运行</span>
                  <strong>
                    {draft.testRunSummary.dryRunStatus} · {draft.testRunSummary.stepCount} 个步骤 ·{' '}
                    {draft.testRunSummary.runtimeStepCount} 个运行节点
                  </strong>
                  <small>
                    {draft.testRunSummary.variableKeys.length > 0
                      ? `变量：${draft.testRunSummary.variableKeys.join('、')}`
                      : '无触发变量'}
                  </small>
                </div>
              ) : null}
              {draft.versionSummary ? (
                <div className="slack-workflow-agent-card">
                  <span>版本摘要</span>
                  <strong>{draft.versionSummary.summary}</strong>
                  <small>
                    {draft.versionSummary.previousUpdatedAt
                      ? `上版 ${draft.versionSummary.previousUpdatedAt}`
                      : '首次保存'}
                  </small>
                  <button
                    className="ghost-action compact-action slack-workflow-agent-card-action"
                    onClick={() => toggleWorkflowVersionDetails(draft.id)}
                    type="button"
                  >
                    {isVersionDetailsOpen ? '收起版本变化' : '查看版本变化'}
                  </button>
                  {isVersionDetailsOpen ? (
                    <div className="slack-workflow-version-details" role="region" aria-label={`${draft.title} 版本变化`}>
                      <p>
                        变更字段：
                        {draft.versionSummary.changedFields.map(getWorkflowVersionFieldLabel).join('、') || '无字段变化'}
                      </p>
                      <p>步骤变化：{formatWorkflowVersionDelta(draft.versionSummary.stepDelta)}</p>
                      <p>来源变化：{formatWorkflowVersionDelta(draft.versionSummary.sourceRefDelta)}</p>
                      <p>触发器：{draft.versionSummary.triggerChanged ? '已变更' : '未变更'}</p>
                      <p>上一版本：{draft.versionSummary.previousUpdatedAt ?? '首次保存'}</p>
                    </div>
                  ) : null}
                </div>
              ) : null}
              <div className="slack-workflow-agent-card">
                <span>Managers</span>
                <strong>{managerSummary.managerLabel}</strong>
                <small>{managerSummary.requiredRoleLabel}</small>
              </div>
            </div>
          </section>
          <section className="slack-workflow-operator-section">
            <div className="slack-workflow-operator-section-heading">
              <h4>治理范围</h4>
              <span>{managerDecision.reason}</span>
            </div>
            <div className="slack-workflow-operator-grid">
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
          </section>
          <section className="slack-workflow-operator-section">
            <div className="slack-workflow-operator-section-heading">
              <h4>发布审批</h4>
              <span>{approvalStatusLabel}</span>
            </div>
            <div className="slack-workflow-operator-grid">
              <div className="slack-workflow-agent-card">
                <span>审批责任</span>
                <strong>审批责任：{approvalRoleLabel}</strong>
                <small>{approvalOwnerLabel}</small>
              </div>
              <div className="slack-workflow-agent-card">
                <span>审批状态</span>
                <strong>状态：{approvalStatusLabel}</strong>
                <small>
                  {draft.approval?.requestedAt
                    ? `请求时间 ${draft.approval.requestedAt}`
                    : draft.scope?.approvalRequired
                      ? '等待提交发布审核'
                      : '当前范围无需审批'}
                </small>
              </div>
              {draft.approval?.decidedBy || draft.approval?.decidedAt ? (
                <div className="slack-workflow-agent-card">
                  <span>审批记录</span>
                  <strong>{draft.approval.decidedBy ? memberNamesById.get(draft.approval.decidedBy) ?? draft.approval.decidedBy : '未记录决策人'}</strong>
                  <small>{draft.approval.decidedAt ?? '未记录决策时间'}</small>
                </div>
              ) : null}
            </div>
          </section>
          <section className="slack-workflow-operator-section">
            <div className="slack-workflow-operator-section-heading">
              <h4>步骤</h4>
              <span>{draft.steps.length} 个步骤</span>
            </div>
            <div className="slack-workflow-run-steps" aria-label={`${draft.title} 详情步骤`}>
              {draft.steps.map((step, index) => (
                <span className="slack-workflow-run-step complete" key={`${draft.id}-detail-${step}-${index}`}>
                  <span>
                    {index + 1}. {step}
                  </span>
                  <small>{recentRun ? dashboardRunStatusLabels[recentRun.status] : '未运行'}</small>
                </span>
              ))}
            </div>
          </section>
          <section className="slack-workflow-operator-section">
            <div className="slack-workflow-operator-section-heading">
              <h4>运行线索</h4>
              <span>{recentRun ? '已建立运行记录' : '暂无运行'}</span>
            </div>
            <div className="slack-workflow-operator-grid">
              <div className="slack-workflow-agent-card">
                <span>最近运行</span>
                <strong>{recentRun ? recentRun.startedAt : '暂无运行'}</strong>
                <small>{recentRun ? dashboardRunStatusLabels[recentRun.status] : '等待第一次执行'}</small>
              </div>
              {waitingRun ? (
                <div className="slack-workflow-agent-card">
                  <span>等待外部回执</span>
                  <strong>{waitingRun.id}</strong>
                  <small>外部系统尚未回写结果</small>
                </div>
              ) : null}
              {failedRun?.failureReason ? (
                <div className="slack-workflow-agent-card">
                  <span>最近失败</span>
                  <strong>{failedRun.failureReason}</strong>
                  <small>{failedRun.id}</small>
                </div>
              ) : null}
            </div>
          </section>
        </aside>
      );
    }

    if (resolvedDashboardSelection.kind === 'candidate') {
      const candidate = generatedCandidates.find((item) => item.id === resolvedDashboardSelection.id);

      if (!candidate) {
        return null;
      }

      return (
        <aside className="slack-workflow-operator-panel" aria-label="Workflow 运营详情">
          <div className="slack-workflow-operator-header">
            <span className="slack-workflow-run-status in_progress">风险 {getCandidateRiskLevel(candidate)}</span>
            <h3>{candidate.title}</h3>
            <p>{candidate.trigger} · model run {candidate.modelRunId}</p>
          </div>
          <div className="slack-workflow-operator-actions">
            <button className="ghost-action compact-action" onClick={() => onOpenBuilder?.(candidate, 'edit')} type="button">
              <ExternalLink size={14} aria-hidden="true" />
              打开候选
            </button>
          </div>
          <section className="slack-workflow-operator-section">
            <div className="slack-workflow-operator-section-heading">
              <h4>生成提示</h4>
              <span>{candidate.steps.length} 个步骤</span>
            </div>
            <p className="slack-workflow-operator-copy">{candidate.prompt}</p>
          </section>
          <section className="slack-workflow-operator-section">
            <div className="slack-workflow-operator-section-heading">
              <h4>校验与来源</h4>
              <span>问题 {candidate.validationIssues?.length ?? 0}</span>
            </div>
            <div className="slack-workflow-operator-grid">
              <div className="slack-workflow-agent-card">
                <span>Validation</span>
                <strong>校验问题 {candidate.validationIssues?.length ?? 0}</strong>
                <small>{candidate.validationIssues?.map((issue) => issue.message).join('；') || '暂无阻塞问题'}</small>
              </div>
              <div className="slack-workflow-agent-card">
                <span>来源</span>
                <strong>{candidate.sourceRefs.join('、')}</strong>
                <small>保留模型生成的上下文引用</small>
              </div>
            </div>
          </section>
          <section className="slack-workflow-operator-section">
            <div className="slack-workflow-operator-section-heading">
              <h4>候选步骤</h4>
              <span>待人工确认</span>
            </div>
            <div className="slack-workflow-run-steps" aria-label={`${candidate.title} 候选步骤`}>
              {candidate.steps.map((step, index) => (
                <span className="slack-workflow-run-step in_progress" key={`${candidate.id}-${step}-${index}`}>
                  <span>
                    {index + 1}. {step}
                  </span>
                  <small>候选</small>
                </span>
              ))}
            </div>
          </section>
        </aside>
      );
    }

    const run = recentRuns.find((item) => item.id === resolvedDashboardSelection.id);

    if (!run) {
      return null;
    }

    const relatedDraft = workflowDrafts.find((draft) => draft.id === run.draftId);
    const waitingExternalReceipt = isRunWaitingForExternalReceipt(run, workflowOutboxItems);

    return (
      <aside className="slack-workflow-operator-panel" aria-label="Workflow 运营详情">
        <div className="slack-workflow-operator-header">
          <span className={`slack-workflow-run-status ${run.status}`}>状态：{dashboardRunStatusLabels[run.status]}</span>
          <h3>{run.title}</h3>
          <p>
            {run.trigger} · {run.startedAt}
          </p>
        </div>
        <div className="slack-workflow-operator-actions">
          <button className="ghost-action compact-action" onClick={() => onOpenRunActivity?.(run.id)} type="button">
            <Search size={14} aria-hidden="true" />
            打开活动日志
          </button>
          {run.retryAvailable ? (
            <span className="channel-tool-draft-status">此运行可从活动日志发起重试</span>
          ) : null}
        </div>
        <section className="slack-workflow-operator-section">
          <div className="slack-workflow-operator-section-heading">
            <h4>运行摘要</h4>
            <span>{relatedDraft?.title ?? '未关联草稿'}</span>
          </div>
          <div className="slack-workflow-operator-grid">
            <div className="slack-workflow-agent-card">
              <span>执行状态</span>
              <strong>{dashboardRunStatusLabels[run.status]}</strong>
              <small>{waitingExternalReceipt ? '仍在等待外部回执' : '无需等待外部回执'}</small>
            </div>
            <div className="slack-workflow-agent-card">
              <span>重试</span>
              <strong>{run.retryCount > 0 ? `已重试 ${run.retryCount} 次` : '未重试'}</strong>
              <small>{run.retryAvailable ? '允许继续重试' : '当前不可重试'}</small>
            </div>
          </div>
          {run.failureReason ? <p className="slack-workflow-run-error">{run.failureReason}</p> : null}
        </section>
        <section className="slack-workflow-operator-section">
          <div className="slack-workflow-operator-section-heading">
            <h4>步骤状态</h4>
            <span>{run.stepResults.length} 条记录</span>
          </div>
          <div className="slack-workflow-run-steps" aria-label={`${run.title} 运行步骤`}>
            {run.stepResults.map((step, index) => (
              <span className={`slack-workflow-run-step ${step.status}`} key={`${run.id}-detail-${step.step}-${index}`}>
                <span>
                  {index + 1}. {step.step}
                </span>
                <small>{step.status}</small>
              </span>
            ))}
          </div>
        </section>
      </aside>
    );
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
            <strong>{failedRuns.length}</strong>
            <span>最近失败</span>
          </div>
          <div>
            <strong>{pendingApprovalDrafts.length}</strong>
            <span>待审批</span>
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
          <label className="slack-workflow-form-field">
            <span>可见范围</span>
            <select
              aria-label="可见范围"
              onChange={(event) => setVisibilityFilter(event.target.value as WorkflowDashboardVisibilityFilter)}
              value={visibilityFilter}
            >
              {dashboardVisibilityFilters.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {isDashboardFilterActive ? (
          <div className="slack-workflow-dashboard-filter-summary" role="status" aria-label="工作流筛选摘要">
            <span>
              {`筛选中：${dashboardFilterSummaryParts.join(' · ')}，${filteredDrafts.length}/${workflowDrafts.length} 个`}
            </span>
            <button className="ghost-action compact-action" onClick={resetWorkflowDashboardFilters} type="button">
              清空工作流筛选
            </button>
          </div>
        ) : null}
        <section className="slack-workflow-operator-queue" aria-label="Workflow 运营队列">
          <button
            className="slack-workflow-operator-queue-card"
            disabled={pendingApprovalDrafts.length === 0}
            onClick={() => {
              const draft = pendingApprovalDrafts[0];

              if (!draft) {
                return;
              }

              setStatusFilter('pending_approval');
              setSelectedDashboardItem({ id: draft.id, kind: 'draft' });
            }}
            type="button"
          >
            <ShieldCheck size={16} aria-hidden="true" />
            <strong>待审批 {pendingApprovalDrafts.length}</strong>
            <span>需要负责人确认发布范围</span>
          </button>
          <button
            className="slack-workflow-operator-queue-card"
            disabled={failedRuns.length === 0}
            onClick={() => {
              const run = failedRuns[0];

              if (!run) {
                return;
              }

              setStatusFilter('failed');
              setSelectedDashboardItem({ id: run.id, kind: 'run' });
            }}
            type="button"
          >
            <AlertTriangle size={16} aria-hidden="true" />
            <strong>失败 {failedRuns.length}</strong>
            <span>需要修复或重试</span>
          </button>
          <button
            className="slack-workflow-operator-queue-card"
            disabled={waitingExternalRuns.length === 0}
            onClick={() => {
              const run = waitingExternalRuns[0];

              if (!run) {
                return;
              }

              setStatusFilter('waiting_external_receipt');
              setSelectedDashboardItem({ id: run.id, kind: 'run' });
            }}
            type="button"
          >
            <Clock3 size={16} aria-hidden="true" />
            <strong>等待回执 {waitingExternalRuns.length}</strong>
            <span>外部系统尚未返回结果</span>
          </button>
          <button
            className="slack-workflow-operator-queue-card"
            disabled={generatedCandidates.length === 0}
            onClick={() => {
              const candidate = candidatesNeedingReview[0] ?? generatedCandidates[0];

              if (!candidate) {
                return;
              }

              setStatusFilter('all');
              setSelectedDashboardItem({ id: candidate.id, kind: 'candidate' });
            }}
            type="button"
          >
            <CheckCircle2 size={16} aria-hidden="true" />
            <strong>候选待确认 {generatedCandidates.length}</strong>
            <span>{candidatesNeedingReview.length} 个需要额外审阅</span>
          </button>
        </section>

        <div className="slack-workflow-dashboard-layout">
          <div className="slack-workflow-dashboard-content">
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
                    const isSelected =
                      resolvedDashboardSelection?.kind === 'draft' && resolvedDashboardSelection.id === draft.id;

                    return (
                      <article className={`slack-workflow-activity-row${isSelected ? ' selected' : ''}`} key={draft.id}>
                        <div className="slack-workflow-activity-row-main">
                          <span className={`slack-workflow-run-status ${failedRun ? 'workflow_error' : 'complete'}`}>
                            {getDraftStatusLabel(draft, isLocallyDisabled)}
                          </span>
                          <h3>{draft.title}</h3>
                          <p>
                            {draft.trigger} · {memberNamesById.get(draft.actorId) ?? draft.actorId} · {draft.updatedAt}
                          </p>
                          <div className="slack-workflow-governance-summary" aria-label={`${draft.title} 治理范围摘要`}>
                            <p>执行：{scopeGovernanceSummary.effectScopeLabel}</p>
                            <p>执行人：{executionGovernanceSummary.workflowExecutionLabel}</p>
                            <p>步骤执行：{executionGovernanceSummary.stepExecutionLabel}</p>
                            <p>读取：{scopeGovernanceSummary.readScopeLabel}</p>
                            <p>审批：{scopeGovernanceSummary.approvalLabel}</p>
                            {draft.template ? <p>模板：{draft.template.id}</p> : null}
                            {draft.testRunSummary ? (
                              <p>
                                测试：{draft.testRunSummary.dryRunStatus} · {draft.testRunSummary.stepCount} 步
                              </p>
                            ) : null}
                            {draft.versionSummary ? <p>版本：{draft.versionSummary.summary}</p> : null}
                          </div>
                          {failedRun?.failureReason ? <p className="slack-workflow-run-error">{failedRun.failureReason}</p> : null}
                          {waitingRun ? <p>等待外部回执：{waitingRun.id}</p> : null}
                        </div>
                        <div className="slack-workflow-activity-row-side">
                          <span>{recentRun ? `最近运行 ${recentRun.startedAt}` : '暂无运行'}</span>
                          <span>{managerDecision.reason}</span>
                          <button
                            className="ghost-action compact-action"
                            onClick={() => setSelectedDashboardItem({ id: draft.id, kind: 'draft' })}
                            type="button"
                          >
                            <Search size={14} aria-hidden="true" />
                            查看详情 {draft.title}
                          </button>
                          <button className="ghost-action compact-action" onClick={() => onOpenBuilder?.(draft, 'edit')} type="button">
                            <Workflow size={14} aria-hidden="true" />
                            打开构建器 {draft.title}
                          </button>
                        </div>
                      </article>
                    );
                  })
                ) : (
                  <div className="slack-workflow-activity-empty">
                    <LayoutDashboard size={18} aria-hidden="true" />
                    <strong>暂无匹配的工作流</strong>
                    <span>
                      {isDashboardFilterActive
                        ? '清空筛选后可查看全部保存的工作流。'
                        : '调整负责人、触发器、状态或可见范围筛选。'}
                    </span>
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
                  generatedCandidates.map((candidate) => {
                    const isSelected =
                      resolvedDashboardSelection?.kind === 'candidate' && resolvedDashboardSelection.id === candidate.id;

                    return (
                      <article className={`slack-workflow-activity-row${isSelected ? ' selected' : ''}`} key={candidate.id}>
                        <div className="slack-workflow-activity-row-main">
                          <span className="slack-workflow-run-status in_progress">风险 {getCandidateRiskLevel(candidate)}</span>
                          <h3>{candidate.title}</h3>
                          <p>{getPromptExcerpt(candidate.prompt)}</p>
                          <div className="slack-workflow-governance-summary">
                            <p>Model run：{candidate.modelRunId}</p>
                            <p>校验问题 {candidate.validationIssues?.length ?? 0}</p>
                            <p>来源：{candidate.sourceRefs.join('、')}</p>
                          </div>
                        </div>
                        <div className="slack-workflow-activity-row-side">
                          <span>{candidate.steps.length} 个步骤</span>
                          <button
                            className="ghost-action compact-action"
                            onClick={() => setSelectedDashboardItem({ id: candidate.id, kind: 'candidate' })}
                            type="button"
                          >
                            <Search size={14} aria-hidden="true" />
                            查看详情 {candidate.title}
                          </button>
                          <button className="ghost-action compact-action" onClick={() => onOpenBuilder?.(candidate, 'edit')} type="button">
                            <ExternalLink size={14} aria-hidden="true" />
                            打开候选 {candidate.title}
                          </button>
                        </div>
                      </article>
                    );
                  })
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
                {recentRuns.map((run) => {
                  const isSelected = resolvedDashboardSelection?.kind === 'run' && resolvedDashboardSelection.id === run.id;

                  return (
                    <article className={`slack-workflow-activity-row${isSelected ? ' selected' : ''}`} key={run.id}>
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
                        <button
                          className="ghost-action compact-action"
                          onClick={() => setSelectedDashboardItem({ id: run.id, kind: 'run' })}
                          type="button"
                        >
                          <Search size={14} aria-hidden="true" />
                          查看详情 {run.title}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>

          {renderDashboardOperatorPanel()}
        </div>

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
                <span>修复检查清单</span>
                <div className="slack-workflow-remediation-list" role="list" aria-label="修复检查清单">
                  {workflowRemediationChecklist.map((item) => (
                    <div className="slack-workflow-remediation-item" key={item.title} role="listitem">
                      <strong>{item.title}</strong>
                      <p>{item.detail}</p>
                    </div>
                  ))}
                </div>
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
