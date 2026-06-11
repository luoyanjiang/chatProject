import type {
  AuditEvent,
  Channel,
  ChannelMember,
  ChannelWorkflowDraft,
  ChannelWorkflowRun,
  ChannelWorkflowRunStatus,
  ChannelWorkflowRunStep,
} from './types';
import { compactAuditIdPart, uniqueStrings } from './workflowCommandTypes';

const compactDraftIdPart = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);

export function buildChannelWorkflowDraftSave({
  actor,
  channel,
  existingDrafts,
  now = new Date(0).toISOString(),
  steps,
  trigger,
}: {
  actor: ChannelMember;
  channel: Channel;
  existingDrafts: ChannelWorkflowDraft[];
  now?: string;
  steps: string[];
  trigger: string;
}): { auditEvent: AuditEvent; draft: ChannelWorkflowDraft } {
  const normalizedSteps = uniqueStrings(steps.map((step) => step.trim()));
  const normalizedTrigger = trigger.trim() || '来自快捷方式';
  const sourceRefs = [`channel:${channel.id}`, `channel-member:${actor.id}`];
  const draftId = `workflow-draft-${channel.id}-${compactDraftIdPart(normalizedTrigger)}`;
  const existingDraft = existingDrafts.find((draft) => draft.id === draftId);
  const draft: ChannelWorkflowDraft = {
    id: draftId,
    actorId: actor.id,
    channelId: channel.id,
    createdAt: existingDraft?.createdAt ?? now,
    sourceRefs,
    status: 'draft',
    steps: normalizedSteps,
    title: `${channel.name} 工作流程草稿`,
    trigger: normalizedTrigger,
    updatedAt: now,
  };
  const auditEvent: AuditEvent = {
    id: `audit-channel-workflow-draft-saved-${draft.id}-${compactAuditIdPart(now)}`,
    action: 'channel_workflow.draft_saved',
    actor: actor.name,
    createdAt: now,
    metadata: {
      sourceRefs,
      stepCount: normalizedSteps.length,
      trigger: normalizedTrigger,
    },
    summary: `${actor.name}保存 ${channel.name} 工作流程草稿。`,
    targetId: draft.id,
    targetType: 'ChannelWorkflowDraft',
  };

  return { auditEvent, draft };
}

const completedRunStatuses = new Set<ChannelWorkflowRunStatus>(['complete', 'workflow_error', 'canceled']);

const buildStepResults = ({
  failureReason,
  now,
  status,
  steps,
}: {
  failureReason?: string;
  now: string;
  status: ChannelWorkflowRunStatus;
  steps: string[];
}): ChannelWorkflowRunStep[] =>
  steps.map((step, index) => {
    if (status === 'complete') {
      return { completedAt: now, status: 'complete', step };
    }

    if (status === 'workflow_error') {
      const isFailureStep = index === steps.length - 1;

      return isFailureStep
        ? { error: failureReason, status: 'workflow_error', step }
        : { completedAt: now, status: 'complete', step };
    }

    if (status === 'awaiting_user_action') {
      const isActionStep = index === steps.length - 1;

      return isActionStep
        ? { status: 'awaiting_user_action', step }
        : { completedAt: now, status: 'complete', step };
    }

    if (status === 'canceled') {
      return { status: 'skipped', step };
    }

    return { status: 'in_progress', step };
  });

export function buildChannelWorkflowRunRecord({
  actor,
  draft,
  existingRuns,
  failureReason,
  now = new Date(0).toISOString(),
  status = 'complete',
}: {
  actor: ChannelMember;
  draft: ChannelWorkflowDraft;
  existingRuns: ChannelWorkflowRun[];
  failureReason?: string;
  now?: string;
  status?: ChannelWorkflowRunStatus;
}): { auditEvent: AuditEvent; run: ChannelWorkflowRun } {
  const normalizedStatus: ChannelWorkflowRunStatus = status;
  const normalizedFailureReason =
    normalizedStatus === 'workflow_error' ? failureReason?.trim() || '工作流程运行失败。' : undefined;
  const sourceRefs = [`channel:${draft.channelId}`, `channel-workflow-draft:${draft.id}`];
  const run: ChannelWorkflowRun = {
    id: `workflow-run-${draft.id}-${existingRuns.length + 1}-${compactAuditIdPart(now)}`,
    actorId: actor.id,
    channelId: draft.channelId,
    completedAt: completedRunStatuses.has(normalizedStatus) ? now : undefined,
    draftId: draft.id,
    failureReason: normalizedFailureReason,
    retryAvailable: normalizedStatus === 'workflow_error',
    retryCount: 0,
    sourceRefs,
    startedAt: now,
    status: normalizedStatus,
    stepResults: buildStepResults({
      failureReason: normalizedFailureReason,
      now,
      status: normalizedStatus,
      steps: draft.steps,
    }),
    title: draft.title,
    trigger: draft.trigger,
  };
  const auditEvent: AuditEvent = {
    id: `audit-channel-workflow-run-recorded-${run.id}`,
    action: 'channel_workflow.run_recorded',
    actor: actor.name,
    createdAt: now,
    metadata: {
      failureReason: normalizedFailureReason,
      sourceRefs,
      status: normalizedStatus,
      stepCount: draft.steps.length,
      trigger: draft.trigger,
    },
    summary:
      normalizedStatus === 'workflow_error'
        ? `${actor.name}记录 ${draft.title} 运行失败。`
        : `${actor.name}记录 ${draft.title} 运行状态：${normalizedStatus}。`,
    targetId: run.id,
    targetType: 'ChannelWorkflowRun',
  };

  return { auditEvent, run };
}

export function retryChannelWorkflowRun({
  actor,
  now = new Date(0).toISOString(),
  run,
}: {
  actor: ChannelMember;
  now?: string;
  run: ChannelWorkflowRun;
}): { auditEvent: AuditEvent; run: ChannelWorkflowRun } {
  const retryCount = run.retryCount + 1;
  const sourceRefs = uniqueStrings([...run.sourceRefs, `channel-workflow-run:${run.id}`]);
  const retriedRun: ChannelWorkflowRun = {
    ...run,
    completedAt: undefined,
    failureReason: undefined,
    retryAvailable: false,
    retryCount,
    sourceRefs,
    startedAt: now,
    status: 'in_progress',
    stepResults: run.stepResults.map((step) => ({
      status: 'in_progress',
      step: step.step,
    })),
  };
  const auditEvent: AuditEvent = {
    id: `audit-channel-workflow-run-retried-${run.id}-${compactAuditIdPart(now)}`,
    action: 'channel_workflow.run_retried',
    actor: actor.name,
    createdAt: now,
    metadata: {
      previousFailureReason: run.failureReason,
      previousStatus: run.status,
      retryCount,
      sourceRefs,
    },
    summary: `${actor.name}重试 ${run.title}。`,
    targetId: run.id,
    targetType: 'ChannelWorkflowRun',
  };

  return { auditEvent, run: retriedRun };
}
