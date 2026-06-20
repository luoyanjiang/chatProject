import type {
  AuditEvent,
  Channel,
  ChannelMember,
  ChannelWorkflowDraft,
  ChannelWorkflowApprovalState,
  ChannelWorkflowFormAnswer,
  ChannelWorkflowFormResponse,
  ChannelWorkflowContextScope,
  ChannelWorkflowConditionBranchPath,
  ChannelWorkflowExecutionPermissions,
  ChannelWorkflowRun,
  ChannelWorkflowRunStatus,
  ChannelWorkflowRunStep,
  ChannelWorkflowHolidayCalendar,
  ChannelWorkflowScheduleConfig,
  ChannelWorkflowScope,
  ChannelWorkflowScopeKind,
  ChannelWorkflowStepDetail,
  RiskLevel,
} from './types';
import { compactAuditIdPart, uniqueStrings } from './workflowCommandTypes';

const compactDraftIdPart = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);

const workflowStepDetailTypes: ChannelWorkflowStepDetail['type'][] = [
  'send_message',
  'collect_form',
  'update_list_item',
  'write_canvas',
  'request_approval',
  'condition_branch',
  'context_injector',
  'agent_caller',
  'human_checkpoint',
  'output_router',
  'external_action_request',
  'evaluation_collector',
];

const workflowFormQuestionTypes = ['short_text', 'long_text', 'single_select', 'multi_select'] as const;
const workflowConditionOperators = [
  'equals',
  'not_equals',
  'contains',
  'exists',
  'not_exists',
  'greater_than',
  'less_than',
] as const;
const workflowRiskLevels: RiskLevel[] = ['L0', 'L1', 'L2', 'L3', 'L4'];
const highRiskWorkflowLevels = new Set<RiskLevel>(['L2', 'L3', 'L4']);
const workflowAgentStepDetailTypes = new Set<ChannelWorkflowStepDetail['type']>([
  'context_injector',
  'agent_caller',
  'human_checkpoint',
  'output_router',
  'external_action_request',
  'evaluation_collector',
]);
const workflowRuntimeStepDetailTypes = new Set<ChannelWorkflowStepDetail['type']>([
  'agent_caller',
  'human_checkpoint',
  'output_router',
  'external_action_request',
  'evaluation_collector',
]);
const workflowAgentSources = ['internal', 'external'] as const;
const workflowCheckpointDecisions = ['approved', 'needs_changes', 'rejected'] as const;
const workflowOutputRouteTargets = [
  'message',
  'canvas',
  'list_item',
  'opportunity_draft',
  'action_request',
  'agent_management_submission',
] as const;
const externalWorkflowOutputRouteTargets = new Set<(typeof workflowOutputRouteTargets)[number]>([
  'action_request',
  'agent_management_submission',
]);
const workflowEvaluationProposalTargets = ['agent_management', 'channel_recommendation', 'workflow_template'] as const;
const workflowConditionBranchPaths = ['then', 'else'] as const;
const workflowStepValidationRuleTypes = ['required_variable', 'condition'] as const;
const workflowStepPostActionTypes = ['send_message', 'run_workflow', 'rewrite_variable'] as const;
const workflowScheduleFrequencies: ChannelWorkflowScheduleConfig['frequency'][] = [
  'once',
  'hourly',
  'daily',
  'weekly',
  'monthly',
  'yearly',
  'cron',
];
const workflowHolidayCalendars: ChannelWorkflowHolidayCalendar[] = ['cn_fixed_holidays', 'us_fixed_holidays'];
const workflowScopeKinds: ChannelWorkflowScopeKind[] = ['personal', 'channel', 'public'];
const workflowFixedHolidayMonthDays: Record<ChannelWorkflowHolidayCalendar, string[]> = {
  cn_fixed_holidays: ['01-01', '05-01', '10-01'],
  us_fixed_holidays: ['01-01', '07-04', '12-25'],
};

export type PersonalAgentDraftNodeType =
  | 'context_injector'
  | 'agent_caller'
  | 'output_router'
  | 'human_in_loop'
  | 'evaluation_collector'
  | 'persona_setter';

export type PersonalAgentWorkflowDraftStatus = 'draft' | 'submitted' | 'published' | 'archived';
export type PersonalAgentWorkflowDraftExternalSubmissionStatus =
  | 'draft'
  | 'ready_for_submission'
  | 'submitted'
  | 'published';

export interface PersonalAgentWorkflowDraftNodePersona {
  constraints: string[];
  role: string;
}

export interface PersonalAgentWorkflowDraftNodeConfig {
  agent?: ChannelWorkflowStepDetail['config']['agent'];
  checkpoint?: ChannelWorkflowStepDetail['config']['checkpoint'];
  contextScope?: ChannelWorkflowStepDetail['config']['contextScope'];
  evaluation?: ChannelWorkflowStepDetail['config']['evaluation'];
  humanCheckpointRequired?: boolean;
  permissionScope?: string[];
  persona?: PersonalAgentWorkflowDraftNodePersona;
  riskLevel?: RiskLevel;
  routes?: ChannelWorkflowStepDetail['config']['routes'];
  sourceRefs?: string[];
}

export interface PersonalAgentWorkflowDraftNode {
  config: PersonalAgentWorkflowDraftNodeConfig;
  id: string;
  label: string;
  type: PersonalAgentDraftNodeType;
}

export interface PersonalAgentWorkflowDraft {
  actorId: string;
  channelId: string;
  contextScope: ChannelWorkflowContextScope;
  createdAt: string;
  externalSubmissionReceiptId?: string;
  externalSubmissionStatus: PersonalAgentWorkflowDraftExternalSubmissionStatus;
  id: string;
  nodes: PersonalAgentWorkflowDraftNode[];
  productionAgentId?: string;
  sourceRefs: string[];
  status: PersonalAgentWorkflowDraftStatus;
  title: string;
  trigger: string;
  updatedAt: string;
}

export interface PersonalAgentWorkflowDraftValidationError {
  code:
    | 'missing_trigger'
    | 'missing_context_scope'
    | 'missing_agent_call'
    | 'missing_human_checkpoint'
    | 'missing_output_route'
    | 'missing_external_published_agent_id';
  message: string;
}

const personalAgentDraftNodeTypes: PersonalAgentDraftNodeType[] = [
  'context_injector',
  'agent_caller',
  'output_router',
  'human_in_loop',
  'evaluation_collector',
  'persona_setter',
];

const isWorkflowStepDetailType = (value: unknown): value is ChannelWorkflowStepDetail['type'] =>
  typeof value === 'string' && workflowStepDetailTypes.includes(value as ChannelWorkflowStepDetail['type']);

const isPersonalAgentDraftNodeType = (value: unknown): value is PersonalAgentDraftNodeType =>
  typeof value === 'string' && personalAgentDraftNodeTypes.includes(value as PersonalAgentDraftNodeType);

const isWorkflowFormQuestionType = (value: unknown): value is (typeof workflowFormQuestionTypes)[number] =>
  typeof value === 'string' && workflowFormQuestionTypes.includes(value as (typeof workflowFormQuestionTypes)[number]);

const isWorkflowRiskLevel = (value: unknown): value is RiskLevel =>
  typeof value === 'string' && workflowRiskLevels.includes(value as RiskLevel);

const isWorkflowScopeKind = (value: unknown): value is ChannelWorkflowScopeKind =>
  typeof value === 'string' && workflowScopeKinds.includes(value as ChannelWorkflowScopeKind);

const isWorkflowAgentSource = (value: unknown): value is (typeof workflowAgentSources)[number] =>
  typeof value === 'string' && workflowAgentSources.includes(value as (typeof workflowAgentSources)[number]);

const isWorkflowCheckpointDecision = (value: unknown): value is (typeof workflowCheckpointDecisions)[number] =>
  typeof value === 'string' &&
  workflowCheckpointDecisions.includes(value as (typeof workflowCheckpointDecisions)[number]);

const isWorkflowConditionOperator = (value: unknown): value is (typeof workflowConditionOperators)[number] =>
  typeof value === 'string' && workflowConditionOperators.includes(value as (typeof workflowConditionOperators)[number]);

const isWorkflowConditionBranchPath = (value: unknown): value is (typeof workflowConditionBranchPaths)[number] =>
  typeof value === 'string' && workflowConditionBranchPaths.includes(value as (typeof workflowConditionBranchPaths)[number]);

const isWorkflowOutputRouteTarget = (value: unknown): value is (typeof workflowOutputRouteTargets)[number] =>
  typeof value === 'string' &&
  workflowOutputRouteTargets.includes(value as (typeof workflowOutputRouteTargets)[number]);

const isWorkflowEvaluationProposalTarget = (
  value: unknown,
): value is (typeof workflowEvaluationProposalTargets)[number] =>
  typeof value === 'string' &&
  workflowEvaluationProposalTargets.includes(value as (typeof workflowEvaluationProposalTargets)[number]);

const isWorkflowStepValidationRuleType = (
  value: unknown,
): value is (typeof workflowStepValidationRuleTypes)[number] =>
  typeof value === 'string' &&
  workflowStepValidationRuleTypes.includes(value as (typeof workflowStepValidationRuleTypes)[number]);

const isWorkflowStepPostActionType = (value: unknown): value is (typeof workflowStepPostActionTypes)[number] =>
  typeof value === 'string' && workflowStepPostActionTypes.includes(value as (typeof workflowStepPostActionTypes)[number]);

const toStringArray = (value: unknown) =>
  Array.isArray(value)
    ? uniqueStrings(value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()))
    : [];

const toTrimmedString = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const workflowTemplateRefFrom = (sourceRefs: string[]) =>
  sourceRefs.find((sourceRef) => sourceRef.startsWith('workflow-template:'));

const workflowTemplateMetadataFrom = (sourceRefs: string[]): ChannelWorkflowDraft['template'] => {
  const sourceRef = workflowTemplateRefFrom(sourceRefs);

  return sourceRef
    ? {
        id: sourceRef.slice('workflow-template:'.length),
        sourceRef,
      }
    : undefined;
};

const workflowTemplateVariablePattern = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

const extractWorkflowTemplateVariables = (value: string | undefined) => {
  if (!value) {
    return [];
  }

  return Array.from(value.matchAll(workflowTemplateVariablePattern)).map((match) => match[1]);
};

const buildWorkflowDraftTestRunSummary = (
  stepDetails: ChannelWorkflowStepDetail[],
): NonNullable<ChannelWorkflowDraft['testRunSummary']> => {
  const runtimeStepCount = stepDetails.filter((step) => workflowRuntimeStepDetailTypes.has(step.type)).length;
  const externalActionCount = stepDetails.filter((step) => step.type === 'external_action_request').length;
  const variableKeys = uniqueStrings(
    stepDetails.flatMap((step) => [
      ...extractWorkflowTemplateVariables(step.config.message),
      ...extractWorkflowTemplateVariables(step.config.agent?.promptTemplate),
      ...(step.config.conditionBranch?.condition.variableRef ? [step.config.conditionBranch.condition.variableRef] : []),
      ...((step.config.triggerConditions ?? []).map((condition) => condition.variableRef)),
      ...((step.config.validationRules ?? []).map((rule) => rule.variableRef ?? rule.condition?.variableRef ?? '')),
    ]),
  ).sort((left, right) => left.localeCompare(right));

  return {
    dryRunStatus: runtimeStepCount > 0 ? 'in_progress' : 'complete',
    externalActionCount,
    runtimeStepCount,
    stepCount: stepDetails.length,
    variableKeys,
  };
};

const sameStringArray = (left: string[], right: string[]) =>
  left.length === right.length && left.every((value, index) => value === right[index]);

const buildWorkflowDraftVersionSummary = ({
  existingDraft,
  sourceRefs,
  stepDetails,
  steps,
  trigger,
}: {
  existingDraft?: ChannelWorkflowDraft;
  sourceRefs: string[];
  stepDetails: ChannelWorkflowStepDetail[];
  steps: string[];
  trigger: string;
}): ChannelWorkflowDraft['versionSummary'] => {
  if (!existingDraft) {
    return undefined;
  }

  const previousStepDetails = existingDraft.stepDetails ?? [];
  const sourceRefChanged = !sameStringArray(existingDraft.sourceRefs, sourceRefs);
  const stepDetailsChanged = JSON.stringify(previousStepDetails) !== JSON.stringify(stepDetails);
  const stepsChanged = !sameStringArray(existingDraft.steps, steps);
  const triggerChanged = existingDraft.trigger !== trigger;
  const changedFields = [
    ...(sourceRefChanged ? ['sourceRefs'] : []),
    ...(stepDetailsChanged ? ['stepDetails'] : []),
    ...(stepsChanged ? ['steps'] : []),
    ...(triggerChanged ? ['trigger'] : []),
  ];
  const stepDelta = steps.length - existingDraft.steps.length;
  const sourceRefDelta = sourceRefs.length - existingDraft.sourceRefs.length;
  const parts = [
    stepDelta !== 0 ? `步骤 ${stepDelta > 0 ? `+${stepDelta}` : stepDelta}` : undefined,
    sourceRefDelta !== 0 ? `来源 ${sourceRefDelta > 0 ? `+${sourceRefDelta}` : sourceRefDelta}` : undefined,
    stepDetailsChanged ? '配置已更新' : undefined,
    triggerChanged ? '触发器已更新' : undefined,
  ].filter((part): part is string => Boolean(part));

  return {
    changedFields,
    previousUpdatedAt: existingDraft.updatedAt,
    sourceRefDelta,
    stepDelta,
    summary: parts.length > 0 ? parts.join(' · ') : '无变化',
    triggerChanged,
  };
};

const normalizeWorkflowExecutionPermissions = (
  value: unknown,
): ChannelWorkflowExecutionPermissions | undefined => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const allowedActorIds = toStringArray((value as { allowedActorIds?: unknown }).allowedActorIds);

  return allowedActorIds.length > 0 ? { allowedActorIds } : undefined;
};

const personalWorkflowChannelRef = (actorId: string) => `personal-channel:${actorId}`;

const normalizeWorkflowScopeKind = (scope: unknown): ChannelWorkflowScopeKind => {
  if (typeof scope === 'object' && scope !== null && isWorkflowScopeKind((scope as { kind?: unknown }).kind)) {
    return (scope as { kind: ChannelWorkflowScopeKind }).kind;
  }

  return 'channel';
};

const normalizeWorkflowScopeChannelIds = ({
  actor,
  channel,
  kind,
  scope,
}: {
  actor: ChannelMember;
  channel: Channel;
  kind: ChannelWorkflowScopeKind;
  scope: unknown;
}) => {
  if (kind === 'personal') {
    return [personalWorkflowChannelRef(actor.id)];
  }

  const requestedChannelIds =
    typeof scope === 'object' && scope !== null
      ? toStringArray((scope as { channelIds?: unknown }).channelIds)
      : [];

  if (kind === 'public') {
    return requestedChannelIds.length > 0 ? requestedChannelIds : [channel.id];
  }

  return [channel.id];
};

const normalizeWorkflowReadChannelIds = ({
  actor,
  scope,
}: {
  actor: ChannelMember;
  scope: unknown;
}) => {
  if (typeof scope !== 'object' || scope === null) {
    return [];
  }

  const rawScope = scope as { channelIds?: unknown; readChannelIds?: unknown };
  const requestedReadChannelIds = [
    ...toStringArray(rawScope.readChannelIds),
    ...toStringArray(rawScope.channelIds),
  ];
  const personalChannelRef = personalWorkflowChannelRef(actor.id);

  return uniqueStrings(
    requestedReadChannelIds.filter((channelId) => channelId && channelId !== personalChannelRef),
  );
};

export function normalizeChannelWorkflowScope({
  actor,
  channel,
  scope,
}: {
  actor: ChannelMember;
  channel: Channel;
  scope?: unknown;
}): ChannelWorkflowScope {
  const kind = normalizeWorkflowScopeKind(scope);
  const channelIds = normalizeWorkflowScopeChannelIds({ actor, channel, kind, scope });
  const readChannelIds = kind === 'personal' ? normalizeWorkflowReadChannelIds({ actor, scope }) : [];

  if (kind === 'personal') {
    return {
      approvalRequired: false,
      channelIds,
      kind,
      label: '个人频道内私有工作流',
      readChannelIds,
      requiredApproverRole: 'self',
      visibility: 'private',
    };
  }

  if (kind === 'public') {
    return {
      approvalRequired: true,
      channelIds,
      kind,
      label: channelIds.length > 1 ? '跨频道公开工作流' : '公开工作流',
      readChannelIds,
      requiredApproverRole: 'super_admin',
      visibility: 'workspace',
    };
  }

  return {
    approvalRequired: true,
    channelIds,
    kind,
    label: `${channel.name} 频道内工作流`,
    readChannelIds,
    requiredApproverRole: 'channel_admin',
    visibility: 'channel',
  };
}

const buildWorkflowApprovalState = ({
  actor,
  existingApproval,
  now,
  requestedStatus,
  scope,
}: {
  actor: ChannelMember;
  existingApproval?: ChannelWorkflowApprovalState;
  now: string;
  requestedStatus: ChannelWorkflowDraft['status'];
  scope: ChannelWorkflowScope;
}): ChannelWorkflowApprovalState => {
  if (requestedStatus !== 'published') {
    return (
      existingApproval ?? {
        requiredApproverRole: scope.requiredApproverRole,
        status: 'not_required',
      }
    );
  }

  if (!scope.approvalRequired) {
    return {
      requiredApproverRole: scope.requiredApproverRole,
      status: 'not_required',
    };
  }

  if (scope.requiredApproverRole === 'channel_admin' && actor.isAdmin) {
    return {
      decidedAt: now,
      decidedBy: actor.id,
      requestedAt: now,
      requiredApproverRole: scope.requiredApproverRole,
      status: 'approved',
    };
  }

  return {
    requestedAt: now,
    requiredApproverRole: scope.requiredApproverRole,
    status: 'pending',
  };
};

export const isChannelWorkflowDraftRunnable = (draft: Pick<ChannelWorkflowDraft, 'approval' | 'status'>) =>
  draft.status === 'published' && draft.approval?.status !== 'pending' && draft.approval?.status !== 'rejected';

const isActiveChannelMember = (member: ChannelMember) =>
  member.invitationStatus !== 'pending' &&
  member.invitationStatus !== 'rejected' &&
  member.invitationStatus !== 'expired';

const isSameWorkflowHumanActor = (actor: ChannelMember, member: ChannelMember) =>
  actor.kind === 'human' && member.kind === 'human' && (member.id === actor.id || member.name === actor.name);

export function findUnauthorizedChannelWorkflowReadChannelIds({
  actor,
  channelMembers,
  scope,
}: {
  actor: ChannelMember;
  channelMembers: ChannelMember[];
  scope?: ChannelWorkflowScope;
}) {
  if (scope?.kind !== 'personal' || scope.readChannelIds.length === 0) {
    return [];
  }

  return scope.readChannelIds.filter(
    (channelId) =>
      !channelMembers.some(
        (member) => member.channelId === channelId && isActiveChannelMember(member) && isSameWorkflowHumanActor(actor, member),
      ),
  );
}

export const channelWorkflowDraftCanObserveChannel = (
  draft: Pick<ChannelWorkflowDraft, 'channelId' | 'scope'>,
  channelId?: string,
) =>
  !channelId ||
  draft.channelId === channelId ||
  (draft.scope?.kind === 'personal' && draft.scope.readChannelIds.includes(channelId));

export interface ChannelWorkflowManagerDecision {
  allowed: boolean;
  reason: string;
  requiredRoleLabel: string;
}

export interface ChannelWorkflowExecutionDecision {
  allowed: boolean;
  deniedStepId?: string;
  reason: string;
  requiredActorIds?: string[];
}

const findWorkflowOwnerMember = ({
  channelMembers,
  draft,
}: {
  channelMembers: ChannelMember[];
  draft: Pick<ChannelWorkflowDraft, 'actorId'>;
}) => channelMembers.find((member) => member.id === draft.actorId);

const isWorkflowOwnerActor = ({
  actor,
  channelMembers,
  draft,
}: {
  actor: ChannelMember;
  channelMembers: ChannelMember[];
  draft: Pick<ChannelWorkflowDraft, 'actorId'>;
}) => {
  if (actor.id === draft.actorId) {
    return true;
  }

  const owner = findWorkflowOwnerMember({ channelMembers, draft });

  return owner ? isSameWorkflowHumanActor(actor, owner) : false;
};

const isWorkflowWorkspaceAdminActor = ({
  actor,
  channelMembers,
}: {
  actor: ChannelMember;
  channelMembers: ChannelMember[];
}) =>
  channelMembers.some(
    (member) => isActiveChannelMember(member) && member.isAdmin && isSameWorkflowHumanActor(actor, member),
  );

const isWorkflowChannelAdminActor = ({
  actor,
  channelMembers,
  channelIds,
}: {
  actor: ChannelMember;
  channelMembers: ChannelMember[];
  channelIds: string[];
}) =>
  channelMembers.some(
    (member) =>
      channelIds.includes(member.channelId) &&
      isActiveChannelMember(member) &&
      member.isAdmin &&
      isSameWorkflowHumanActor(actor, member),
  );

const workflowExecutionScopeChannelIds = (
  draft: Pick<ChannelWorkflowDraft, 'channelId' | 'scope'>,
) => (draft.scope?.channelIds.length ? draft.scope.channelIds : [draft.channelId]);

const isWorkflowExecutionWorkspaceMember = ({
  actor,
  channelMembers,
}: {
  actor: ChannelMember;
  channelMembers: ChannelMember[];
}) =>
  channelMembers.some(
    (member) =>
      isActiveChannelMember(member) &&
      member.kind === 'human' &&
      isSameWorkflowHumanActor(actor, member),
  );

const isWorkflowExecutionScopeMember = ({
  actor,
  channelMembers,
  draft,
}: {
  actor: ChannelMember;
  channelMembers: ChannelMember[];
  draft: Pick<ChannelWorkflowDraft, 'actorId' | 'channelId' | 'scope'>;
}) => {
  if (draft.scope?.kind === 'personal') {
    return isWorkflowOwnerActor({ actor, channelMembers, draft });
  }

  if (draft.scope?.kind === 'public') {
    return isWorkflowExecutionWorkspaceMember({ actor, channelMembers });
  }

  const channelIds = workflowExecutionScopeChannelIds(draft);

  return channelMembers.some(
    (member) =>
      channelIds.includes(member.channelId) &&
      isActiveChannelMember(member) &&
      member.kind === 'human' &&
      isSameWorkflowHumanActor(actor, member),
  );
};

const isWorkflowExecutionActorAllowedByList = ({
  actor,
  allowedActorIds,
  channelMembers,
}: {
  actor: ChannelMember;
  allowedActorIds: string[];
  channelMembers: ChannelMember[];
}) =>
  allowedActorIds.some((allowedActorId) => {
    if (actor.id === allowedActorId) {
      return true;
    }

    const allowedMember = channelMembers.find((member) => member.id === allowedActorId);

    return allowedMember ? isSameWorkflowHumanActor(actor, allowedMember) : false;
  });

export function buildChannelWorkflowExecutionDecision({
  actor,
  channelMembers,
  draft,
  stepIds,
}: {
  actor?: ChannelMember;
  channelMembers: ChannelMember[];
  draft: Pick<
    ChannelWorkflowDraft,
    'actorId' | 'channelId' | 'executionPermissions' | 'id' | 'scope' | 'status' | 'stepDetails'
  >;
  stepIds?: string[];
}): ChannelWorkflowExecutionDecision {
  if (!actor || actor.kind !== 'human' || !isActiveChannelMember(actor)) {
    return {
      allowed: false,
      reason: '当前操作者不能执行此工作流。',
    };
  }

  if (!isWorkflowExecutionScopeMember({ actor, channelMembers, draft })) {
    return {
      allowed: false,
      reason:
        draft.scope?.kind === 'personal'
          ? '个人工作流只能由创建者执行。'
          : '当前成员不在工作流作用范围内。',
    };
  }

  const draftAllowedActorIds = draft.executionPermissions?.allowedActorIds ?? [];

  if (
    draftAllowedActorIds.length > 0 &&
    !isWorkflowExecutionActorAllowedByList({
      actor,
      allowedActorIds: draftAllowedActorIds,
      channelMembers,
    })
  ) {
    return {
      allowed: false,
      reason: '此工作流只允许指定成员执行。',
      requiredActorIds: draftAllowedActorIds,
    };
  }

  const scopedStepIds = stepIds ? new Set(stepIds) : undefined;
  const deniedStep = (draft.stepDetails ?? []).find((step) => {
    if (scopedStepIds && !scopedStepIds.has(step.id)) {
      return false;
    }

    const stepAllowedActorIds = step.config.executionPermissions?.allowedActorIds ?? [];

    return (
      stepAllowedActorIds.length > 0 &&
      !isWorkflowExecutionActorAllowedByList({
        actor,
        allowedActorIds: stepAllowedActorIds,
        channelMembers,
      })
    );
  });

  if (deniedStep) {
    return {
      allowed: false,
      deniedStepId: deniedStep.id,
      reason: `步骤“${deniedStep.label}”只允许指定成员执行。`,
      requiredActorIds: deniedStep.config.executionPermissions?.allowedActorIds ?? [],
    };
  }

  return {
    allowed: true,
    reason:
      draftAllowedActorIds.length > 0
        ? '当前成员在工作流执行名单内。'
        : draft.scope?.kind === 'personal'
          ? '个人工作流创建者可以执行。'
          : '共享工作流未限制执行人，频道成员可以执行。',
  };
}

export function buildChannelWorkflowManagerDecision({
  actor,
  channelMembers,
  draft,
}: {
  actor?: ChannelMember;
  channelMembers: ChannelMember[];
  draft: Pick<ChannelWorkflowDraft, 'actorId' | 'channelId' | 'scope'>;
}): ChannelWorkflowManagerDecision {
  if (!actor || actor.kind !== 'human' || !isActiveChannelMember(actor)) {
    return {
      allowed: false,
      reason: '当前操作者不能管理此工作流。',
      requiredRoleLabel: '需要人类成员身份',
    };
  }

  if (isWorkflowOwnerActor({ actor, channelMembers, draft })) {
    return {
      allowed: true,
      reason: '创建者可以管理此工作流。',
      requiredRoleLabel: '创建者',
    };
  }

  if (draft.scope?.kind === 'personal') {
    return {
      allowed: false,
      reason: '只能由创建者管理个人工作流。',
      requiredRoleLabel: '创建者',
    };
  }

  if (draft.scope?.kind === 'public') {
    if (isWorkflowWorkspaceAdminActor({ actor, channelMembers })) {
      return {
        allowed: true,
        reason: '超级管理员可以管理公开工作流。',
        requiredRoleLabel: '超级管理员',
      };
    }

    return {
      allowed: false,
      reason: '只能由创建者或超级管理员管理此工作流。',
      requiredRoleLabel: '创建者或超级管理员',
    };
  }

  const channelIds = draft.scope?.channelIds.length ? draft.scope.channelIds : [draft.channelId];

  if (isWorkflowChannelAdminActor({ actor, channelMembers, channelIds })) {
    return {
      allowed: true,
      reason: '频道管理员可以管理此工作流。',
      requiredRoleLabel: '创建者或频道管理员',
    };
  }

  return {
    allowed: false,
    reason: '只能由创建者或频道管理员管理此工作流。',
    requiredRoleLabel: '创建者或频道管理员',
  };
}

export interface ChannelWorkflowManagerSummary {
  managerIds: string[];
  managerLabel: string;
  requiredRoleLabel: string;
}

export function buildChannelWorkflowManagerSummary({
  channelMembers,
  draft,
}: {
  channelMembers: ChannelMember[];
  draft: Pick<ChannelWorkflowDraft, 'actorId' | 'channelId' | 'scope'>;
}): ChannelWorkflowManagerSummary {
  const channelIds = draft.scope?.channelIds.length ? draft.scope.channelIds : [draft.channelId];
  const owner = findWorkflowOwnerMember({ channelMembers, draft });
  const adminManagers = channelMembers.filter((member) => {
    if (!isActiveChannelMember(member) || !member.isAdmin) {
      return false;
    }

    if (draft.scope?.kind === 'personal') {
      return false;
    }

    if (draft.scope?.kind === 'public') {
      return member.kind === 'human';
    }

    return channelIds.includes(member.channelId);
  });
  const managers = [
    ...(owner && isActiveChannelMember(owner) ? [owner] : []),
    ...adminManagers,
  ].filter((member, index, members) => members.findIndex((candidate) => candidate.id === member.id) === index);
  const managerNames = managers.map((member) => member.name || member.id);
  const requiredRoleLabel =
    draft.scope?.kind === 'personal'
      ? '创建者'
      : draft.scope?.kind === 'public'
        ? '创建者或超级管理员'
        : '创建者或频道管理员';

  return {
    managerIds: managers.map((member) => member.id),
    managerLabel: managerNames.length > 0 ? managerNames.join('、') : requiredRoleLabel,
    requiredRoleLabel,
  };
}

export interface ChannelWorkflowScopeGovernanceSummary {
  approvalLabel: string;
  effectScopeLabel: string;
  readScopeLabel: string;
  runStateLabel: string;
}

export interface ChannelWorkflowExecutionGovernanceSummary {
  stepExecutionLabel: string;
  workflowExecutionLabel: string;
}

const workflowApprovalStatusLabels: Record<ChannelWorkflowApprovalState['status'], string> = {
  approved: '已批准',
  not_required: '不需要审批',
  pending: '待审批',
  rejected: '已拒绝',
};

const workflowApprovalRoleLabels: Record<ChannelWorkflowScope['requiredApproverRole'], string> = {
  channel_admin: '频道管理员',
  self: '个人私有',
  super_admin: '超级管理员',
};

const joinWorkflowChannelIds = (channelIds: string[]) => channelIds.join('、');

const workflowActorLabel = (actorId: string, channelMembers: ChannelMember[]) =>
  channelMembers.find((member) => member.id === actorId)?.name ?? actorId;

const joinWorkflowActorLabels = (actorIds: string[], channelMembers: ChannelMember[]) =>
  actorIds.map((actorId) => workflowActorLabel(actorId, channelMembers)).join('、');

const buildWorkflowRunStateLabel = (
  draft: Pick<ChannelWorkflowDraft, 'approval' | 'status'>,
): ChannelWorkflowScopeGovernanceSummary['runStateLabel'] => {
  if (draft.approval?.status === 'pending') {
    return '等待审批后可运行';
  }

  if (draft.approval?.status === 'rejected') {
    return '审批已拒绝';
  }

  if (draft.status === 'published') {
    return '已发布，可运行';
  }

  if (draft.status === 'disabled') {
    return '已禁用';
  }

  if (draft.status === 'archived') {
    return '已归档';
  }

  return '草稿，尚未运行';
};

const buildWorkflowApprovalLabel = ({
  approval,
  scope,
}: Pick<ChannelWorkflowDraft, 'approval' | 'scope'>): ChannelWorkflowScopeGovernanceSummary['approvalLabel'] => {
  if (scope?.kind === 'personal') {
    return '个人私有，无需管理员审批';
  }

  const requiredApproverRole = approval?.requiredApproverRole ?? scope?.requiredApproverRole ?? 'channel_admin';
  const approvalStatus = approval?.status ?? 'pending';

  return `${workflowApprovalRoleLabels[requiredApproverRole]}审批，${workflowApprovalStatusLabels[approvalStatus]}`;
};

export function buildChannelWorkflowScopeGovernanceSummary(
  draft: Pick<ChannelWorkflowDraft, 'approval' | 'channelId' | 'scope' | 'status'>,
): ChannelWorkflowScopeGovernanceSummary {
  const scope = draft.scope;

  if (scope?.kind === 'personal') {
    return {
      approvalLabel: buildWorkflowApprovalLabel(draft),
      effectScopeLabel: '仅个人频道内生效',
      readScopeLabel:
        scope.readChannelIds.length > 0
          ? `可只读 ${scope.readChannelIds.length} 个有访问权限的频道：${joinWorkflowChannelIds(scope.readChannelIds)}`
          : '仅读取个人频道',
      runStateLabel: buildWorkflowRunStateLabel(draft),
    };
  }

  if (scope?.kind === 'public') {
    return {
      approvalLabel: buildWorkflowApprovalLabel(draft),
      effectScopeLabel:
        scope.channelIds.length > 1
          ? `跨 ${scope.channelIds.length} 个频道公开生效：${joinWorkflowChannelIds(scope.channelIds)}`
          : '工作区公开生效',
      readScopeLabel: '读取公开作用范围内频道',
      runStateLabel: buildWorkflowRunStateLabel(draft),
    };
  }

  return {
    approvalLabel: buildWorkflowApprovalLabel(draft),
    effectScopeLabel:
      scope && scope.channelIds.length > 1
        ? `仅 ${scope.channelIds.length} 个频道内生效：${joinWorkflowChannelIds(scope.channelIds)}`
        : '仅当前频道内生效',
    readScopeLabel: '读取当前频道',
    runStateLabel: buildWorkflowRunStateLabel(draft),
  };
}

export function buildChannelWorkflowExecutionGovernanceSummary({
  channelMembers,
  draft,
}: {
  channelMembers: ChannelMember[];
  draft: Pick<
    ChannelWorkflowDraft,
    'actorId' | 'channelId' | 'executionPermissions' | 'id' | 'scope' | 'status' | 'stepDetails'
  >;
}): ChannelWorkflowExecutionGovernanceSummary {
  const workflowActorIds = draft.executionPermissions?.allowedActorIds ?? [];
  const restrictedSteps = (draft.stepDetails ?? []).filter(
    (step) => (step.config.executionPermissions?.allowedActorIds.length ?? 0) > 0,
  );

  return {
    stepExecutionLabel:
      restrictedSteps.length > 0
        ? `${restrictedSteps.length} 个步骤有单独执行人：${restrictedSteps.map((step) => step.label).join('、')}`
        : '步骤继承工作流执行权限',
    workflowExecutionLabel:
      workflowActorIds.length > 0
        ? `仅 ${workflowActorIds.length} 人可执行：${joinWorkflowActorLabels(workflowActorIds, channelMembers)}`
        : draft.scope?.kind === 'personal'
          ? '仅创建者执行'
          : '分享范围内成员可执行',
  };
}

const parseValidDate = (value: string) => {
  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? undefined : date;
};

const startOfUtcDay = (date: Date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

const hasSameUtcTimeOfDay = (left: Date, right: Date) =>
  left.getUTCHours() === right.getUTCHours() && left.getUTCMinutes() === right.getUTCMinutes();

const hasSameUtcMinuteOfHour = (left: Date, right: Date) => left.getUTCMinutes() === right.getUTCMinutes();

const normalizeScheduleInterval = (value: unknown) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 1;
  }

  return Math.max(1, Math.floor(value));
};

const normalizeScheduleOccurrenceCount = (value: unknown) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undefined;
  }

  return Math.max(1, Math.floor(value));
};

const normalizeScheduleWeekOfMonth = (value: unknown) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undefined;
  }

  const normalized = Math.floor(value);

  return normalized >= 1 && normalized <= 5 ? normalized : undefined;
};

const isWithinScheduleOccurrenceCount = (schedule: ChannelWorkflowScheduleConfig, occurrenceIndex: number) => {
  const occurrenceCount = normalizeScheduleOccurrenceCount(schedule.occurrenceCount);

  return occurrenceCount === undefined || occurrenceIndex < occurrenceCount;
};

const getUtcWeekOfMonth = (date: Date) => Math.floor((date.getUTCDate() - 1) / 7) + 1;

interface WorkflowCronExpression {
  daysOfMonth: Set<number>;
  daysOfWeek: Set<number>;
  hours: Set<number>;
  minutes: Set<number>;
  months: Set<number>;
}

const parseCronFieldNumber = (value: string, min: number, max: number) => {
  if (!/^\d+$/.test(value)) {
    return undefined;
  }

  const parsed = Number.parseInt(value, 10);

  return parsed >= min && parsed <= max ? parsed : undefined;
};

const parseCronField = (
  field: string,
  min: number,
  max: number,
  normalizeValue: (value: number) => number | undefined = (value) => value,
) => {
  const values = new Set<number>();

  for (const part of field.split(',')) {
    const [rangePart, stepPart, extraPart] = part.split('/');

    if (!rangePart || extraPart !== undefined) {
      return undefined;
    }

    const step = stepPart === undefined ? 1 : parseCronFieldNumber(stepPart, 1, max - min + 1);

    if (step === undefined) {
      return undefined;
    }

    const rangeBounds = rangePart.split('-');
    let rangeStart: number | undefined;
    let rangeEnd: number | undefined;

    if (rangePart === '*') {
      rangeStart = min;
      rangeEnd = max;
    } else if (rangeBounds.length === 2) {
      rangeStart = parseCronFieldNumber(rangeBounds[0], min, max);
      rangeEnd = parseCronFieldNumber(rangeBounds[1], min, max);
    } else if (rangeBounds.length === 1) {
      rangeStart = parseCronFieldNumber(rangePart, min, max);
      rangeEnd = rangeStart;
    }

    if (rangeStart === undefined || rangeEnd === undefined || rangeStart > rangeEnd) {
      return undefined;
    }

    for (let value = rangeStart; value <= rangeEnd; value += step) {
      const normalized = normalizeValue(value);

      if (normalized === undefined) {
        return undefined;
      }

      values.add(normalized);
    }
  }

  return values.size > 0 ? values : undefined;
};

const parseWorkflowCronExpression = (value: string): WorkflowCronExpression | undefined => {
  const fields = value.trim().replace(/\s+/g, ' ').split(' ');

  if (fields.length !== 5) {
    return undefined;
  }

  const minutes = parseCronField(fields[0], 0, 59);
  const hours = parseCronField(fields[1], 0, 23);
  const daysOfMonth = parseCronField(fields[2], 1, 31);
  const months = parseCronField(fields[3], 1, 12);
  const daysOfWeek = parseCronField(fields[4], 0, 7, (day) => (day === 7 ? 0 : day));

  return minutes && hours && daysOfMonth && months && daysOfWeek
    ? { daysOfMonth, daysOfWeek, hours, minutes, months }
    : undefined;
};

const normalizeWorkflowScheduleCronExpression = (value: unknown) => {
  const cronExpression = toTrimmedString(value).replace(/\s+/g, ' ');

  return cronExpression && parseWorkflowCronExpression(cronExpression) ? cronExpression : undefined;
};

const isWorkflowScheduleCronDue = (schedule: ChannelWorkflowScheduleConfig, scheduledAt: Date) => {
  const cronExpression = normalizeWorkflowScheduleCronExpression(schedule.cronExpression);
  const parsed = cronExpression ? parseWorkflowCronExpression(cronExpression) : undefined;

  return parsed
    ? parsed.minutes.has(scheduledAt.getUTCMinutes()) &&
        parsed.hours.has(scheduledAt.getUTCHours()) &&
        parsed.daysOfMonth.has(scheduledAt.getUTCDate()) &&
        parsed.months.has(scheduledAt.getUTCMonth() + 1) &&
        parsed.daysOfWeek.has(scheduledAt.getUTCDay())
    : false;
};

const normalizeWorkflowScheduleDaysOfWeek = (value: unknown) =>
  Array.isArray(value)
    ? uniqueStrings(
        value
          .map((item) => (typeof item === 'number' && Number.isFinite(item) ? Math.floor(item) : undefined))
          .filter((item): item is number => typeof item === 'number' && item >= 0 && item <= 6)
          .map((item) => String(item)),
      ).map((item) => Number(item))
    : undefined;

const normalizeWorkflowScheduleSkipDates = (value: unknown) =>
  Array.isArray(value)
    ? uniqueStrings(
        value.flatMap((item) => {
          if (typeof item !== 'string') {
            return [];
          }

          const date = parseValidDate(item.trim());

          return date ? [date.toISOString().slice(0, 10)] : [];
        }),
      )
    : undefined;

const normalizeWorkflowScheduleHolidayCalendar = (value: unknown) =>
  typeof value === 'string' && workflowHolidayCalendars.includes(value as ChannelWorkflowHolidayCalendar)
    ? (value as ChannelWorkflowHolidayCalendar)
    : undefined;

const normalizeWorkflowScheduleHolidayCalendarSourceRef = (value: unknown) => {
  const ref = toTrimmedString(value);

  return ref && ref.length <= 160 ? ref : undefined;
};

export type ChannelWorkflowScheduleDueOptions = {
  holidayCalendarDates?: Record<string, unknown>;
};

interface ChannelWorkflowSchedulePreviewOptions extends ChannelWorkflowScheduleDueOptions {
  from?: string;
  limit?: number;
}

const normalizeWorkflowScheduleExternalHolidayDates = (value: unknown) =>
  new Set(normalizeWorkflowScheduleSkipDates(value) ?? []);

const isWorkflowScheduleHoliday = (
  schedule: ChannelWorkflowScheduleConfig,
  scheduledAt: Date,
  options: ChannelWorkflowScheduleDueOptions = {},
) => {
  const holidayCalendar = normalizeWorkflowScheduleHolidayCalendar(schedule.holidayCalendar);
  const scheduledDate = scheduledAt.toISOString().slice(0, 10);

  if (holidayCalendar && workflowFixedHolidayMonthDays[holidayCalendar].includes(scheduledDate.slice(5, 10))) {
    return true;
  }

  if (!schedule.holidayCalendarSourceRef) {
    return false;
  }

  return normalizeWorkflowScheduleExternalHolidayDates(
    options.holidayCalendarDates?.[schedule.holidayCalendarSourceRef],
  ).has(scheduledDate);
};

export const normalizeChannelWorkflowScheduleConfig = (value: unknown): ChannelWorkflowScheduleConfig | undefined => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const candidate = value as {
    cronExpression?: unknown;
    daysOfWeek?: unknown;
    endAt?: unknown;
    frequency?: unknown;
    holidayCalendar?: unknown;
    holidayCalendarSourceRef?: unknown;
    interval?: unknown;
    occurrenceCount?: unknown;
    skipDates?: unknown;
    startAt?: unknown;
    timezone?: unknown;
    weekOfMonth?: unknown;
  };
  const frequency = workflowScheduleFrequencies.includes(
    candidate.frequency as ChannelWorkflowScheduleConfig['frequency'],
  )
    ? (candidate.frequency as ChannelWorkflowScheduleConfig['frequency'])
    : undefined;
  const startAt = typeof candidate.startAt === 'string' ? parseValidDate(candidate.startAt.trim()) : undefined;

  if (!frequency || !startAt) {
    return undefined;
  }

  const cronExpression = normalizeWorkflowScheduleCronExpression(candidate.cronExpression);

  if (frequency === 'cron' && !cronExpression) {
    return undefined;
  }

  const daysOfWeek = normalizeWorkflowScheduleDaysOfWeek(candidate.daysOfWeek);
  const endAt = typeof candidate.endAt === 'string' ? parseValidDate(candidate.endAt.trim()) : undefined;
  const holidayCalendar = normalizeWorkflowScheduleHolidayCalendar(candidate.holidayCalendar);
  const holidayCalendarSourceRef = normalizeWorkflowScheduleHolidayCalendarSourceRef(candidate.holidayCalendarSourceRef);
  const occurrenceCount = normalizeScheduleOccurrenceCount(candidate.occurrenceCount);
  const skipDates = normalizeWorkflowScheduleSkipDates(candidate.skipDates);
  const weekOfMonth = normalizeScheduleWeekOfMonth(candidate.weekOfMonth);

  return {
    ...(frequency === 'cron' && cronExpression ? { cronExpression } : {}),
    ...(daysOfWeek && daysOfWeek.length > 0 ? { daysOfWeek } : {}),
    ...(endAt && endAt.getTime() >= startAt.getTime() ? { endAt: endAt.toISOString() } : {}),
    frequency,
    ...(holidayCalendar ? { holidayCalendar } : {}),
    ...(holidayCalendarSourceRef ? { holidayCalendarSourceRef } : {}),
    interval: normalizeScheduleInterval(candidate.interval),
    ...(occurrenceCount && frequency !== 'cron' ? { occurrenceCount } : {}),
    ...(skipDates && skipDates.length > 0 ? { skipDates } : {}),
    startAt: startAt.toISOString(),
    timezone: typeof candidate.timezone === 'string' && candidate.timezone.trim() ? candidate.timezone.trim() : 'UTC',
    ...(weekOfMonth && frequency === 'monthly' ? { weekOfMonth } : {}),
  };
};

export const isChannelWorkflowScheduleDue = (
  schedule: ChannelWorkflowScheduleConfig | undefined,
  scheduledAtValue: string,
  options: ChannelWorkflowScheduleDueOptions = {},
) => {
  if (!schedule) {
    return false;
  }

  const startAt = parseValidDate(schedule.startAt);
  const scheduledAt = parseValidDate(scheduledAtValue);
  const endAt = schedule.endAt ? parseValidDate(schedule.endAt) : undefined;

  if (!startAt || !scheduledAt || scheduledAt.getTime() < startAt.getTime()) {
    return false;
  }

  if (endAt && scheduledAt.getTime() > endAt.getTime()) {
    return false;
  }

  if (schedule.skipDates?.includes(scheduledAt.toISOString().slice(0, 10))) {
    return false;
  }

  if (isWorkflowScheduleHoliday(schedule, scheduledAt, options)) {
    return false;
  }

  if (schedule.frequency === 'cron') {
    return isWorkflowScheduleCronDue(schedule, scheduledAt);
  }

  if (schedule.frequency === 'once') {
    return startAt.getTime() === scheduledAt.getTime() && isWithinScheduleOccurrenceCount(schedule, 0);
  }

  const interval = Math.max(1, schedule.interval);

  if (schedule.frequency === 'hourly') {
    if (!hasSameUtcMinuteOfHour(startAt, scheduledAt)) {
      return false;
    }

    const hourDiff = Math.floor((scheduledAt.getTime() - startAt.getTime()) / 3600000);

    return hourDiff % interval === 0 && isWithinScheduleOccurrenceCount(schedule, hourDiff / interval);
  }

  if (!hasSameUtcTimeOfDay(startAt, scheduledAt)) {
    return false;
  }

  if (schedule.frequency === 'monthly') {
    const monthDiff =
      (scheduledAt.getUTCFullYear() - startAt.getUTCFullYear()) * 12 +
      (scheduledAt.getUTCMonth() - startAt.getUTCMonth());
    const allowedDays = schedule.daysOfWeek && schedule.daysOfWeek.length > 0 ? schedule.daysOfWeek : undefined;

    if (allowedDays || schedule.weekOfMonth) {
      const weekOfMonth = schedule.weekOfMonth ?? getUtcWeekOfMonth(startAt);

      return (
        (!allowedDays || allowedDays.includes(scheduledAt.getUTCDay())) &&
        getUtcWeekOfMonth(scheduledAt) === weekOfMonth &&
        monthDiff % interval === 0 &&
        isWithinScheduleOccurrenceCount(schedule, monthDiff / interval)
      );
    }

    return (
      scheduledAt.getUTCDate() === startAt.getUTCDate() &&
      monthDiff % interval === 0 &&
      isWithinScheduleOccurrenceCount(schedule, monthDiff / interval)
    );
  }

  if (schedule.frequency === 'yearly') {
    const yearDiff = scheduledAt.getUTCFullYear() - startAt.getUTCFullYear();

    return (
      scheduledAt.getUTCMonth() === startAt.getUTCMonth() &&
      scheduledAt.getUTCDate() === startAt.getUTCDate() &&
      yearDiff % interval === 0 &&
      isWithinScheduleOccurrenceCount(schedule, yearDiff / interval)
    );
  }

  const dayDiff = Math.floor((startOfUtcDay(scheduledAt) - startOfUtcDay(startAt)) / 86400000);

  if (schedule.frequency === 'daily') {
    return dayDiff % interval === 0 && isWithinScheduleOccurrenceCount(schedule, dayDiff / interval);
  }

  const scheduledDay = scheduledAt.getUTCDay();
  const allowedDays = schedule.daysOfWeek && schedule.daysOfWeek.length > 0 ? schedule.daysOfWeek : [startAt.getUTCDay()];
  const weekDiff = Math.floor(dayDiff / 7);

  return (
    allowedDays.includes(scheduledDay) &&
    weekDiff % interval === 0 &&
    isWithinScheduleOccurrenceCount(schedule, weekDiff / interval)
  );
};

const addWorkflowSchedulePreviewStep = (value: Date, schedule: ChannelWorkflowScheduleConfig) => {
  if (schedule.frequency === 'cron') {
    return new Date(value.getTime() + 60000);
  }

  if (schedule.frequency === 'hourly') {
    return new Date(value.getTime() + 3600000);
  }

  return new Date(value.getTime() + 86400000);
};

export const buildChannelWorkflowSchedulePreviewTicks = (
  schedule: ChannelWorkflowScheduleConfig | undefined,
  options: ChannelWorkflowSchedulePreviewOptions = {},
) => {
  const requestedLimit = Math.floor(options.limit ?? 3);

  if (!schedule || requestedLimit <= 0) {
    return [];
  }

  const startAt = parseValidDate(schedule.startAt);
  const from = options.from ? parseValidDate(options.from) : undefined;

  if (!startAt || (options.from && !from)) {
    return [];
  }

  const limit = Math.min(requestedLimit, 10);
  const previewTicks: string[] = [];
  let cursor = new Date(startAt);

  for (let index = 0; index < 20000 && previewTicks.length < limit; index += 1) {
    if (
      (!from || cursor.getTime() >= from.getTime()) &&
      isChannelWorkflowScheduleDue(schedule, cursor.toISOString(), options)
    ) {
      previewTicks.push(cursor.toISOString());
    }

    cursor = addWorkflowSchedulePreviewStep(cursor, schedule);
  }

  return previewTicks;
};

const normalizeWorkflowStepButtons = (value: unknown) =>
  Array.isArray(value)
    ? value.flatMap((item) => {
        if (!item || typeof item !== 'object') {
          return [];
        }

        const candidate = item as { label?: unknown; value?: unknown };
        const label = typeof candidate.label === 'string' ? candidate.label.trim() : '';
        const buttonValue = typeof candidate.value === 'string' ? candidate.value.trim() : '';

        return label && buttonValue ? [{ label, value: buttonValue }] : [];
      })
    : [];

const normalizeWorkflowFormConfig = (value: unknown): ChannelWorkflowStepDetail['config']['form'] => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const candidate = value as { questions?: unknown; title?: unknown };
  const title = typeof candidate.title === 'string' ? candidate.title.trim() : '';
  const questions = Array.isArray(candidate.questions)
    ? candidate.questions.flatMap((item, index) => {
        if (!item || typeof item !== 'object') {
          return [];
        }

        const question = item as {
          id?: unknown;
          label?: unknown;
          options?: unknown;
          required?: unknown;
          type?: unknown;
        };
        const label = typeof question.label === 'string' ? question.label.trim() : '';

        if (!label || !isWorkflowFormQuestionType(question.type)) {
          return [];
        }

        const id =
          typeof question.id === 'string' && question.id.trim()
            ? question.id.trim()
            : `question-${index + 1}`;
        const options = toStringArray(question.options);

        return [
          {
            id,
            label,
            ...(options.length > 0 ? { options } : {}),
            ...(typeof question.required === 'boolean' ? { required: question.required } : {}),
            type: question.type,
          },
        ];
      })
    : [];

  if (!title && questions.length === 0) {
    return undefined;
  }

  return {
    questions,
    title: title || '工作流表单',
  };
};

const normalizeWorkflowContextScope = (
  value: unknown,
): ChannelWorkflowStepDetail['config']['contextScope'] => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const candidate = value as Record<string, unknown>;
  const channelId = toTrimmedString(candidate.channelId);
  const sourceRefs = toStringArray(candidate.sourceRefs);
  const permissionScope = toStringArray(candidate.permissionScope);

  if (!channelId || sourceRefs.length === 0 || permissionScope.length === 0) {
    return undefined;
  }

  const contextScope: NonNullable<ChannelWorkflowStepDetail['config']['contextScope']> = {
    channelId,
    permissionScope,
    sourceRefs,
  };
  const threadId = toTrimmedString(candidate.threadId);
  const canvasId = toTrimmedString(candidate.canvasId);
  const listId = toTrimmedString(candidate.listId);
  const contextSnapshotId = toTrimmedString(candidate.contextSnapshotId);

  const messageIds = toStringArray(candidate.messageIds);
  const listItemIds = toStringArray(candidate.listItemIds);
  const topicRefs = toStringArray(candidate.topicRefs);
  const opportunityRefs = toStringArray(candidate.opportunityRefs);

  if (threadId) {
    contextScope.threadId = threadId;
  }

  if (canvasId) {
    contextScope.canvasId = canvasId;
  }

  if (listId) {
    contextScope.listId = listId;
  }

  if (contextSnapshotId) {
    contextScope.contextSnapshotId = contextSnapshotId;
  }

  if (messageIds.length > 0) {
    contextScope.messageIds = messageIds;
  }

  if (listItemIds.length > 0) {
    contextScope.listItemIds = listItemIds;
  }

  if (topicRefs.length > 0) {
    contextScope.topicRefs = topicRefs;
  }

  if (opportunityRefs.length > 0) {
    contextScope.opportunityRefs = opportunityRefs;
  }

  return contextScope;
};

const normalizeWorkflowAgentConfig = (value: unknown): ChannelWorkflowStepDetail['config']['agent'] => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const candidate = value as Record<string, unknown>;
  const agentId = toTrimmedString(candidate.agentId);
  const promptTemplate = toTrimmedString(candidate.promptTemplate);
  const purpose = toTrimmedString(candidate.purpose);

  if (!agentId || !promptTemplate || !purpose) {
    return undefined;
  }

  const agentConfig: NonNullable<ChannelWorkflowStepDetail['config']['agent']> = {
    agentId,
    allowedActions: toStringArray(candidate.allowedActions),
    blockedActions: toStringArray(candidate.blockedActions),
    contextRefs: toStringArray(candidate.contextRefs),
    promptTemplate,
    purpose,
    source: isWorkflowAgentSource(candidate.source) ? candidate.source : 'internal',
  };
  const agentVersion = toTrimmedString(candidate.agentVersion);
  const outputSchemaRef = toTrimmedString(candidate.outputSchemaRef);
  const registryRef = toTrimmedString(candidate.registryRef);

  if (agentVersion) {
    agentConfig.agentVersion = agentVersion;
  }

  if (outputSchemaRef) {
    agentConfig.outputSchemaRef = outputSchemaRef;
  }

  if (registryRef) {
    agentConfig.registryRef = registryRef;
  }

  return agentConfig;
};

const normalizeWorkflowCheckpointConfig = (
  value: unknown,
): ChannelWorkflowStepDetail['config']['checkpoint'] => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const candidate = value as Record<string, unknown>;
  const checkpointReason = toTrimmedString(candidate.checkpointReason);
  const decisionOptions = Array.isArray(candidate.decisionOptions)
    ? candidate.decisionOptions.filter(isWorkflowCheckpointDecision)
    : [];

  if (!checkpointReason || decisionOptions.length === 0) {
    return undefined;
  }

  const checkpointConfig: NonNullable<ChannelWorkflowStepDetail['config']['checkpoint']> = {
    checkpointReason,
    decisionOptions,
  };
  const requiredReviewerRole = toTrimmedString(candidate.requiredReviewerRole);

  if (requiredReviewerRole) {
    checkpointConfig.requiredReviewerRole = requiredReviewerRole;
  }

  return checkpointConfig;
};

const normalizeWorkflowOutputRoutes = (
  value: unknown,
  riskLevel: RiskLevel,
): ChannelWorkflowStepDetail['config']['routes'] => {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const routes = value.flatMap((item) => {
    if (!item || typeof item !== 'object') {
      return [];
    }

    const candidate = item as Record<string, unknown>;
    const id = toTrimmedString(candidate.id);
    const idempotencyKey = toTrimmedString(candidate.idempotencyKey);
    const payloadRef = toTrimmedString(candidate.payloadRef);

    if (!id || !isWorkflowOutputRouteTarget(candidate.target) || !idempotencyKey || !payloadRef) {
      return [];
    }

    const requiresCheckpoint =
      candidate.requiresCheckpoint === true ||
      highRiskWorkflowLevels.has(riskLevel) ||
      externalWorkflowOutputRouteTargets.has(candidate.target);
    const route: NonNullable<ChannelWorkflowStepDetail['config']['routes']>[number] = {
      id,
      idempotencyKey,
      payloadRef,
      requiresCheckpoint,
      target: candidate.target,
    };
    const targetRef = toTrimmedString(candidate.targetRef);

    if (targetRef) {
      route.targetRef = targetRef;
    }

    return [route];
  });

  return routes.length > 0 ? routes : undefined;
};

const normalizeWorkflowExternalActionConfig = (
  value: unknown,
): ChannelWorkflowStepDetail['config']['externalAction'] => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const candidate = value as Record<string, unknown>;
  const operation = toTrimmedString(candidate.operation);
  const payloadSchemaRef = toTrimmedString(candidate.payloadSchemaRef);
  const receiptSchemaRef = toTrimmedString(candidate.receiptSchemaRef);
  const targetSystem = toTrimmedString(candidate.targetSystem);

  return operation && payloadSchemaRef && receiptSchemaRef && targetSystem
    ? {
        operation,
        payloadSchemaRef,
        receiptSchemaRef,
        targetSystem,
      }
    : undefined;
};

const normalizeWorkflowConditionRule = (
  value: unknown,
): NonNullable<ChannelWorkflowStepDetail['config']['conditionBranch']>['condition'] | undefined => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const candidate = value as Record<string, unknown>;
  const variableRef = toTrimmedString(candidate.variableRef);

  if (!variableRef || !isWorkflowConditionOperator(candidate.operator)) {
    return undefined;
  }

  const valueRef = toTrimmedString(candidate.value);

  return {
    operator: candidate.operator,
    ...(valueRef ? { value: valueRef } : {}),
    variableRef,
  };
};

const normalizeWorkflowConditionRules = (
  value: unknown,
): NonNullable<ChannelWorkflowStepDetail['config']['triggerConditions']> =>
  Array.isArray(value) ? value.flatMap((item) => normalizeWorkflowConditionRule(item) ?? []) : [];

const normalizeWorkflowStepValidationRules = (
  value: unknown,
): NonNullable<ChannelWorkflowStepDetail['config']['validationRules']> => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item, index) => {
    if (!item || typeof item !== 'object') {
      return [];
    }

    const candidate = item as Record<string, unknown>;
    const type = isWorkflowStepValidationRuleType(candidate.type) ? candidate.type : undefined;
    const variableRef = toTrimmedString(candidate.variableRef);
    const condition = normalizeWorkflowConditionRule(candidate.condition);
    const label = toTrimmedString(candidate.label);
    const message = toTrimmedString(candidate.message);

    if (!type) {
      return [];
    }

    if (type === 'required_variable' && !variableRef) {
      return [];
    }

    if (type === 'condition' && !condition) {
      return [];
    }

    const id = toTrimmedString(candidate.id) || `validation-rule-${index + 1}`;

    return [
      {
        id,
        label: label || (variableRef ? `${variableRef} 必填` : `验证条件 ${index + 1}`),
        ...(message ? { message } : {}),
        ...(condition ? { condition } : {}),
        type,
        ...(variableRef ? { variableRef } : {}),
      },
    ];
  });
};

const normalizeWorkflowStepJumpCount = (value: unknown) => {
  const numericValue =
    typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value.trim()) : undefined;

  if (typeof numericValue !== 'number' || !Number.isFinite(numericValue)) {
    return undefined;
  }

  const normalized = Math.floor(numericValue);

  return normalized >= 1 ? normalized : undefined;
};

const normalizeWorkflowStepJumpRules = (
  value: unknown,
): NonNullable<ChannelWorkflowStepDetail['config']['jumpRules']> => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item, index) => {
    if (!item || typeof item !== 'object') {
      return [];
    }

    const candidate = item as Record<string, unknown>;
    const targetStepLabel = toTrimmedString(candidate.targetStepLabel);

    if (!targetStepLabel) {
      return [];
    }

    const condition = normalizeWorkflowConditionRule(candidate.condition);
    const id = toTrimmedString(candidate.id) || `jump-rule-${index + 1}`;
    const label = toTrimmedString(candidate.label) || `跳转到 ${targetStepLabel}`;
    const maxJumpCount = normalizeWorkflowStepJumpCount(candidate.maxJumpCount);
    const targetResolutionCandidate = toTrimmedString(candidate.targetResolution);
    const targetResolution =
      targetResolutionCandidate === 'pending' || targetResolutionCandidate === 'resolved'
        ? targetResolutionCandidate
        : undefined;

    return [
      {
        ...(condition ? { condition } : {}),
        id,
        label,
        ...(maxJumpCount ? { maxJumpCount } : {}),
        ...(targetResolution ? { targetResolution } : {}),
        targetStepLabel,
      },
    ];
  });
};

const normalizeWorkflowPostActionInputVariables = (value: unknown): Record<string, string> | undefined => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }

  const inputVariables = Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .map(([key, variableValue]) => {
        const normalizedKey = key.trim();
        const normalizedValue =
          typeof variableValue === 'string'
            ? variableValue.trim()
            : typeof variableValue === 'number' || typeof variableValue === 'boolean'
              ? String(variableValue)
              : '';

        return [normalizedKey, normalizedValue] as const;
      })
      .filter(([key, variableValue]) => key.length > 0 && variableValue.length > 0),
  );

  return Object.keys(inputVariables).length > 0 ? inputVariables : undefined;
};

const normalizeWorkflowPostActionValue = (value: unknown): string | undefined => {
  if (typeof value === 'string') {
    return value.trim();
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  return undefined;
};

const normalizeWorkflowStepPostActions = (
  value: unknown,
): NonNullable<ChannelWorkflowStepDetail['config']['postActions']> => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item, index) => {
    if (!item || typeof item !== 'object') {
      return [];
    }

    const candidate = item as Record<string, unknown>;
    const type = isWorkflowStepPostActionType(candidate.type) ? candidate.type : undefined;
    const label = toTrimmedString(candidate.label);

    if (!type || !label) {
      return [];
    }

    const message = toTrimmedString(candidate.message);
    const conditions = normalizeWorkflowConditionRules(candidate.conditions);
    const targetVariableRef = toTrimmedString(candidate.targetVariableRef);
    const targetWorkflowDraftId = toTrimmedString(candidate.targetWorkflowDraftId);
    const rewriteValue = normalizeWorkflowPostActionValue(candidate.value);

    if (type === 'send_message' && !message) {
      return [];
    }

    if (type === 'run_workflow' && !targetWorkflowDraftId) {
      return [];
    }

    if (type === 'rewrite_variable' && (!targetVariableRef || rewriteValue === undefined)) {
      return [];
    }

    const id = toTrimmedString(candidate.id) || `post-action-${index + 1}`;
    const variables = toStringArray(candidate.variables);
    const inputVariables = normalizeWorkflowPostActionInputVariables(candidate.inputVariables);

    return [
      {
        id,
        ...(conditions.length > 0 ? { conditions } : {}),
        ...(inputVariables ? { inputVariables } : {}),
        label,
        ...(message ? { message } : {}),
        ...(targetVariableRef ? { targetVariableRef } : {}),
        ...(targetWorkflowDraftId ? { targetWorkflowDraftId } : {}),
        type,
        ...(rewriteValue !== undefined ? { value: rewriteValue } : {}),
        ...(variables.length > 0 ? { variables } : {}),
      },
    ];
  });
};

const normalizeWorkflowNestedConditionBranches = (
  value: unknown,
  depth = 0,
): NonNullable<ChannelWorkflowStepDetail['config']['conditionBranch']>['nestedBranches'] => {
  if (!Array.isArray(value) || depth > 4) {
    return undefined;
  }

  const branches = value.flatMap((item) => {
    if (!item || typeof item !== 'object') {
      return [];
    }

    const candidate = item as Record<string, unknown>;
    const condition = normalizeWorkflowConditionRule(candidate.condition);
    const elseStepLabels = toStringArray(candidate.elseStepLabels);
    const id = toTrimmedString(candidate.id);
    const label = toTrimmedString(candidate.label);
    const thenStepLabels = toStringArray(candidate.thenStepLabels);
    const children = normalizeWorkflowNestedConditionBranches(candidate.children, depth + 1);

    return id && label && isWorkflowConditionBranchPath(candidate.parentPath) && condition && thenStepLabels.length > 0
      ? [
          {
            ...(children && children.length > 0 ? { children } : {}),
            condition,
            ...(elseStepLabels.length > 0 ? { elseStepLabels } : {}),
            id,
            label,
            parentPath: candidate.parentPath,
            thenStepLabels,
          },
        ]
      : [];
  });

  return branches.length > 0 ? branches : undefined;
};

const normalizeWorkflowConditionBranchConfig = (
  value: unknown,
): ChannelWorkflowStepDetail['config']['conditionBranch'] => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const candidate = value as Record<string, unknown>;
  const condition = normalizeWorkflowConditionRule(candidate.condition);
  const thenStepLabels = toStringArray(candidate.thenStepLabels);
  const elseStepLabels = toStringArray(candidate.elseStepLabels);
  const nestedBranches = normalizeWorkflowNestedConditionBranches(candidate.nestedBranches);

  if (!condition || thenStepLabels.length === 0) {
    return undefined;
  }

  return {
    condition,
    ...(elseStepLabels.length > 0 ? { elseStepLabels } : {}),
    ...(nestedBranches && nestedBranches.length > 0 ? { nestedBranches } : {}),
    thenStepLabels,
  };
};

const normalizeWorkflowEvaluationConfig = (
  value: unknown,
): ChannelWorkflowStepDetail['config']['evaluation'] => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const candidate = value as Record<string, unknown>;
  const ratingOptions = toStringArray(candidate.ratingOptions);

  if (ratingOptions.length === 0) {
    return undefined;
  }

  const evaluationConfig: NonNullable<ChannelWorkflowStepDetail['config']['evaluation']> = {
    ratingOptions,
  };
  const agentRunRef = toTrimmedString(candidate.agentRunRef);

  if (agentRunRef) {
    evaluationConfig.agentRunRef = agentRunRef;
  }

  if (isWorkflowEvaluationProposalTarget(candidate.proposalTarget)) {
    evaluationConfig.proposalTarget = candidate.proposalTarget;
  }

  return evaluationConfig;
};

const normalizePersonalAgentPersonaConfig = (value: unknown): PersonalAgentWorkflowDraftNodePersona | undefined => {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const candidate = value as Record<string, unknown>;
  const role = toTrimmedString(candidate.role);
  const constraints = toStringArray(candidate.constraints);

  if (!role && constraints.length === 0) {
    return undefined;
  }

  return {
    constraints,
    role: role || '个人智能体',
  };
};

export function normalizePersonalAgentWorkflowDraftNodes(value: unknown): PersonalAgentWorkflowDraftNode[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item, index) => {
    if (!item || typeof item !== 'object') {
      return [];
    }

    const candidate = item as {
      config?: unknown;
      id?: unknown;
      label?: unknown;
      type?: unknown;
    };
    const label = toTrimmedString(candidate.label);

    if (!label || !isPersonalAgentDraftNodeType(candidate.type)) {
      return [];
    }

    const configCandidate =
      candidate.config && typeof candidate.config === 'object'
        ? (candidate.config as Record<string, unknown>)
        : {};
    const riskLevel = isWorkflowRiskLevel(configCandidate.riskLevel) ? configCandidate.riskLevel : 'L1';
    const config: PersonalAgentWorkflowDraftNodeConfig = {};
    const contextScope = normalizeWorkflowContextScope(configCandidate.contextScope);
    const agent = normalizeWorkflowAgentConfig(configCandidate.agent);
    const checkpoint = normalizeWorkflowCheckpointConfig(configCandidate.checkpoint);
    const routes = normalizeWorkflowOutputRoutes(configCandidate.routes, riskLevel);
    const evaluation = normalizeWorkflowEvaluationConfig(configCandidate.evaluation);
    const persona = normalizePersonalAgentPersonaConfig(configCandidate.persona);
    const sourceRefs = toStringArray(configCandidate.sourceRefs);
    const permissionScope = toStringArray(configCandidate.permissionScope);

    if (contextScope) {
      config.contextScope = contextScope;
    }

    if (agent) {
      config.agent = agent;
    }

    if (checkpoint) {
      config.checkpoint = checkpoint;
    }

    if (routes) {
      config.routes = routes;
    }

    if (evaluation) {
      config.evaluation = evaluation;
    }

    if (persona) {
      config.persona = persona;
    }

    if (sourceRefs.length > 0) {
      config.sourceRefs = sourceRefs;
    }

    if (permissionScope.length > 0) {
      config.permissionScope = permissionScope;
    }

    config.riskLevel = riskLevel;
    config.humanCheckpointRequired =
      candidate.type === 'human_in_loop' ||
      configCandidate.humanCheckpointRequired === true ||
      Boolean(routes?.some((route) => route.requiresCheckpoint));

    return [
      {
        config,
        id: toTrimmedString(candidate.id) || `personal-agent-node-${candidate.type}-${index + 1}`,
        label,
        type: candidate.type,
      },
    ];
  });
}

const hasValidContextScope = (contextScope?: ChannelWorkflowContextScope) =>
  Boolean(
    contextScope?.channelId &&
      contextScope.sourceRefs.length > 0 &&
      contextScope.permissionScope.length > 0,
  );

export function validatePersonalAgentWorkflowDraft(input: {
  contextScope?: ChannelWorkflowContextScope;
  externalSubmissionStatus?: PersonalAgentWorkflowDraftExternalSubmissionStatus;
  nodes?: PersonalAgentWorkflowDraftNode[];
  productionAgentId?: string;
  status?: PersonalAgentWorkflowDraftStatus;
  title?: string;
  trigger?: string;
}): { errors: PersonalAgentWorkflowDraftValidationError[]; isValid: boolean } {
  const nodes = input.nodes ?? [];
  const errors: PersonalAgentWorkflowDraftValidationError[] = [];

  if (!input.trigger?.trim()) {
    errors.push({
      code: 'missing_trigger',
      message: '个人智能体草稿需要声明触发器。',
    });
  }

  if (!hasValidContextScope(input.contextScope)) {
    errors.push({
      code: 'missing_context_scope',
      message: '个人智能体草稿需要声明上下文来源、来源引用和权限范围。',
    });
  }

  if (!nodes.some((node) => node.type === 'agent_caller' && node.config.agent)) {
    errors.push({
      code: 'missing_agent_call',
      message: '个人智能体草稿需要至少一个 Agent 调用节点。',
    });
  }

  if (!nodes.some((node) => node.type === 'human_in_loop' || node.config.humanCheckpointRequired === true)) {
    errors.push({
      code: 'missing_human_checkpoint',
      message: '个人智能体草稿需要至少一个人工确认节点。',
    });
  }

  if (!nodes.some((node) => node.type === 'output_router' && (node.config.routes?.length ?? 0) > 0)) {
    errors.push({
      code: 'missing_output_route',
      message: '个人智能体草稿需要至少一个输出路由节点。',
    });
  }

  if (input.status === 'published' && !input.productionAgentId?.trim()) {
    errors.push({
      code: 'missing_external_published_agent_id',
      message: '没有外部 Agent 管理系统返回的生产 Agent ID 时，SignalHub 不能标记为已发布。',
    });
  }

  return {
    errors,
    isValid: errors.length === 0,
  };
}

export function normalizeChannelWorkflowStepDetails(value: unknown): ChannelWorkflowStepDetail[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item, index) => {
    if (!item || typeof item !== 'object') {
      return [];
    }

    const candidate = item as {
      config?: unknown;
      id?: unknown;
      label?: unknown;
      type?: unknown;
    };
    const label = typeof candidate.label === 'string' ? candidate.label.trim() : '';

    if (!label || !isWorkflowStepDetailType(candidate.type)) {
      return [];
    }

    const configCandidate =
      candidate.config && typeof candidate.config === 'object'
        ? (candidate.config as Record<string, unknown>)
        : {};
    const message = typeof configCandidate.message === 'string' ? configCandidate.message.trim() : '';
    const variables = toStringArray(configCandidate.variables);
    const buttons = normalizeWorkflowStepButtons(configCandidate.buttons);
    const form = normalizeWorkflowFormConfig(configCandidate.form);
    const executionPermissions = normalizeWorkflowExecutionPermissions(configCandidate.executionPermissions);
    const riskLevel = isWorkflowRiskLevel(configCandidate.riskLevel) ? configCandidate.riskLevel : 'L1';
    const isAgentStep = workflowAgentStepDetailTypes.has(candidate.type);
    const sourceRefs = toStringArray(configCandidate.sourceRefs);
    const permissionScope = toStringArray(configCandidate.permissionScope);
    const contextScope = normalizeWorkflowContextScope(configCandidate.contextScope);
    const agent = normalizeWorkflowAgentConfig(configCandidate.agent);
    const checkpoint = normalizeWorkflowCheckpointConfig(configCandidate.checkpoint);
    const conditionBranch = normalizeWorkflowConditionBranchConfig(configCandidate.conditionBranch);
    const triggerConditions = normalizeWorkflowConditionRules(configCandidate.triggerConditions);
    const validationRules = normalizeWorkflowStepValidationRules(configCandidate.validationRules);
    const jumpRules = normalizeWorkflowStepJumpRules(configCandidate.jumpRules);
    const postActions = normalizeWorkflowStepPostActions(configCandidate.postActions);
    const routes = normalizeWorkflowOutputRoutes(configCandidate.routes, riskLevel);
    const externalAction = normalizeWorkflowExternalActionConfig(configCandidate.externalAction);
    const evaluation = normalizeWorkflowEvaluationConfig(configCandidate.evaluation);
    const requiresWorkflowCheckpoint =
      highRiskWorkflowLevels.has(riskLevel) ||
      candidate.type === 'external_action_request' ||
      Boolean(externalAction) ||
      Boolean(routes?.some((route) => route.requiresCheckpoint));
    const config: ChannelWorkflowStepDetail['config'] = {};

    if (message) {
      config.message = message;
    }

    if (variables.length > 0) {
      config.variables = variables;
    }

    if (buttons.length > 0) {
      config.buttons = buttons;
    }

    if (form) {
      config.form = form;
    }

    if (executionPermissions) {
      config.executionPermissions = executionPermissions;
    }

    if (triggerConditions.length > 0) {
      config.triggerConditions = triggerConditions;
    }

    if (validationRules.length > 0) {
      config.validationRules = validationRules;
    }

    if (jumpRules.length > 0) {
      config.jumpRules = jumpRules;

      if (sourceRefs.length > 0) {
        config.sourceRefs = sourceRefs;
      }

      if (permissionScope.length > 0) {
        config.permissionScope = permissionScope;
      }
    }

    if (postActions.length > 0) {
      config.postActions = postActions;
    }

    if (candidate.type === 'condition_branch' && conditionBranch) {
      config.conditionBranch = conditionBranch;

      if (sourceRefs.length > 0) {
        config.sourceRefs = sourceRefs;
      }

      if (permissionScope.length > 0) {
        config.permissionScope = permissionScope;
      }
    }

    if (isAgentStep) {
      if (sourceRefs.length > 0) {
        config.sourceRefs = sourceRefs;
      }

      if (permissionScope.length > 0) {
        config.permissionScope = permissionScope;
      }

      config.riskLevel = riskLevel;
      config.humanCheckpointRequired =
        configCandidate.humanCheckpointRequired === true || requiresWorkflowCheckpoint;

      if (contextScope) {
        config.contextScope = contextScope;
      }

      if (agent) {
        config.agent = agent;
      }

      if (checkpoint) {
        config.checkpoint = checkpoint;
      }

      if (routes) {
        config.routes = routes;
      }

      if (externalAction) {
        config.externalAction = externalAction;
      }

      if (evaluation) {
        config.evaluation = evaluation;
      }
    }

    const id =
      typeof candidate.id === 'string' && candidate.id.trim()
        ? candidate.id.trim()
        : `step-${candidate.type}-${index + 1}`;

    return [
      {
        config,
        id,
        label,
        type: candidate.type,
      },
    ];
  });
}

export function buildChannelWorkflowDraftSave({
  actor,
  channel,
  existingDrafts,
  executionPermissions,
  now = new Date(0).toISOString(),
  schedule,
  scope,
  sourceRefs: inputSourceRefs = [],
  status,
  stepDetails,
  steps,
  title,
  trigger,
}: {
  actor: ChannelMember;
  channel: Channel;
  existingDrafts: ChannelWorkflowDraft[];
  executionPermissions?: unknown;
  now?: string;
  schedule?: ChannelWorkflowScheduleConfig;
  scope?: unknown;
  sourceRefs?: string[];
  status?: ChannelWorkflowDraft['status'];
  stepDetails?: ChannelWorkflowStepDetail[];
  steps: string[];
  title?: string;
  trigger: string;
}): { auditEvent: AuditEvent; draft: ChannelWorkflowDraft } {
  const normalizedSteps = uniqueStrings(steps.map((step) => step.trim()));
  const normalizedTrigger = trigger.trim() || '来自快捷方式';
  const normalizedTitle = title?.trim() || `${channel.name} 工作流程草稿`;
  const normalizedSchedule =
    normalizedTrigger === '按时间表' ? normalizeChannelWorkflowScheduleConfig(schedule) : undefined;
  const normalizedStepDetails = normalizeChannelWorkflowStepDetails(stepDetails);
  const normalizedExecutionPermissions = normalizeWorkflowExecutionPermissions(executionPermissions);
  const executionRestrictedStepDetails = normalizedStepDetails.filter(
    (step) => (step.config.executionPermissions?.allowedActorIds.length ?? 0) > 0,
  );
  const executionRestrictedStepActorIds = uniqueStrings(
    executionRestrictedStepDetails.flatMap((step) => step.config.executionPermissions?.allowedActorIds ?? []),
  );
  const formTitles = uniqueStrings(
    normalizedStepDetails.flatMap((step) => (step.config.form?.title ? [step.config.form.title] : [])),
  );
  const sourceRefs = uniqueStrings([
    `channel:${channel.id}`,
    `channel-member:${actor.id}`,
    ...inputSourceRefs.map((sourceRef) => sourceRef.trim()).filter(Boolean),
  ]);
  const draftId = title?.trim()
    ? `workflow-draft-${channel.id}-${compactDraftIdPart(normalizedTitle)}-${compactDraftIdPart(normalizedTrigger)}`
    : `workflow-draft-${channel.id}-${compactDraftIdPart(normalizedTrigger)}`;
  const existingDraft = existingDrafts.find((draft) => draft.id === draftId);
  const allowedDraftStatuses = new Set<ChannelWorkflowDraft['status']>([
    'archived',
    'disabled',
    'draft',
    'published',
  ]);
  const normalizedStatus: ChannelWorkflowDraft['status'] =
    status && allowedDraftStatuses.has(status) ? status : 'draft';
  const normalizedScope = normalizeChannelWorkflowScope({ actor, channel, scope });
  const approval = buildWorkflowApprovalState({
    actor,
    existingApproval: existingDraft?.approval,
    now,
    requestedStatus: normalizedStatus,
    scope: normalizedScope,
  });
  const effectiveStatus: ChannelWorkflowDraft['status'] =
    normalizedStatus === 'published' && approval.status === 'pending' ? 'draft' : normalizedStatus;
  const template = workflowTemplateMetadataFrom(sourceRefs);
  const testRunSummary = buildWorkflowDraftTestRunSummary(normalizedStepDetails);
  const versionSummary = buildWorkflowDraftVersionSummary({
    existingDraft,
    sourceRefs,
    stepDetails: normalizedStepDetails,
    steps: normalizedSteps,
    trigger: normalizedTrigger,
  });
  const draft: ChannelWorkflowDraft = {
    id: draftId,
    approval,
    actorId: actor.id,
    channelId: channel.id,
    createdAt: existingDraft?.createdAt ?? now,
    ...(normalizedExecutionPermissions ? { executionPermissions: normalizedExecutionPermissions } : {}),
    sourceRefs,
    ...(normalizedSchedule ? { schedule: normalizedSchedule } : {}),
    scope: normalizedScope,
    status: effectiveStatus,
    stepDetails: normalizedStepDetails.length > 0 ? normalizedStepDetails : undefined,
    steps: normalizedSteps,
    ...(template ? { template } : {}),
    testRunSummary,
    title: normalizedTitle,
    trigger: normalizedTrigger,
    updatedAt: now,
    ...(versionSummary ? { versionSummary } : {}),
  };
  const auditEvent: AuditEvent = {
    id: `audit-channel-workflow-draft-saved-${draft.id}-${compactAuditIdPart(now)}`,
    action: 'channel_workflow.draft_saved',
    actor: actor.name,
    createdAt: now,
    metadata: {
      sourceRefs,
      ...(formTitles.length > 0 ? { formTitles } : {}),
      publishReview:
        normalizedStatus === 'published'
          ? approval.status === 'pending'
            ? 'pending'
            : approval.status === 'not_required'
              ? 'not_required'
              : 'approved'
          : 'not_submitted',
      requiredApproverRole: normalizedScope.requiredApproverRole,
      workflowReadChannelIds: normalizedScope.readChannelIds,
      ...(normalizedExecutionPermissions
        ? {
            workflowExecutionActorIds: normalizedExecutionPermissions.allowedActorIds,
            workflowExecutionRestricted: true,
          }
        : {
            workflowExecutionRestricted: false,
          }),
      ...(template
        ? {
            templateId: template.id,
            templateSourceRef: template.sourceRef,
          }
        : {}),
      testRunDryRunStatus: testRunSummary.dryRunStatus,
      testRunExternalActionCount: testRunSummary.externalActionCount,
      testRunRuntimeStepCount: testRunSummary.runtimeStepCount,
      testRunVariableKeys: testRunSummary.variableKeys,
      ...(versionSummary
        ? {
            versionChangedFields: versionSummary.changedFields,
            versionPreviousUpdatedAt: versionSummary.previousUpdatedAt,
            versionSourceRefDelta: versionSummary.sourceRefDelta,
            versionStepDelta: versionSummary.stepDelta,
            versionSummary: versionSummary.summary,
            versionTriggerChanged: versionSummary.triggerChanged,
          }
        : {}),
      workflowScopeChannelIds: normalizedScope.channelIds,
      workflowScopeKind: normalizedScope.kind,
      workflowScopeVisibility: normalizedScope.visibility,
      ...(executionRestrictedStepDetails.length > 0
        ? {
            workflowStepExecutionActorIds: executionRestrictedStepActorIds,
            workflowStepExecutionRestrictedCount: executionRestrictedStepDetails.length,
            workflowStepExecutionRestrictedStepIds: executionRestrictedStepDetails.map((step) => step.id),
          }
        : {
            workflowStepExecutionRestrictedCount: 0,
          }),
      ...(normalizedSchedule
        ? {
            ...(normalizedSchedule.daysOfWeek ? { scheduleDaysOfWeek: normalizedSchedule.daysOfWeek } : {}),
            ...(normalizedSchedule.cronExpression
              ? { scheduleCronExpression: normalizedSchedule.cronExpression }
              : {}),
            ...(normalizedSchedule.endAt ? { scheduleEndAt: normalizedSchedule.endAt } : {}),
            scheduleFrequency: normalizedSchedule.frequency,
            ...(normalizedSchedule.holidayCalendar
              ? { scheduleHolidayCalendar: normalizedSchedule.holidayCalendar }
              : {}),
            ...(normalizedSchedule.holidayCalendarSourceRef
              ? { scheduleHolidayCalendarSourceRef: normalizedSchedule.holidayCalendarSourceRef }
              : {}),
            ...(normalizedSchedule.occurrenceCount
              ? { scheduleOccurrenceCount: normalizedSchedule.occurrenceCount }
              : {}),
            ...(normalizedSchedule.skipDates ? { scheduleSkipDates: normalizedSchedule.skipDates } : {}),
            scheduleStartAt: normalizedSchedule.startAt,
            scheduleTimezone: normalizedSchedule.timezone,
            ...(normalizedSchedule.weekOfMonth ? { scheduleWeekOfMonth: normalizedSchedule.weekOfMonth } : {}),
          }
        : {}),
      status: effectiveStatus,
      stepDetailCount: normalizedStepDetails.length,
      stepTypes: uniqueStrings(normalizedStepDetails.map((step) => step.type)),
      stepCount: normalizedSteps.length,
      trigger: normalizedTrigger,
    },
    summary:
      normalizedStatus === 'published'
        ? `${actor.name}提交 ${channel.name} 工作流程发布审核。`
        : normalizedStatus === 'disabled'
          ? `${actor.name}禁用 ${normalizedTitle}。`
          : `${actor.name}保存 ${channel.name} 工作流程草稿。`,
    targetId: draft.id,
    targetType: 'ChannelWorkflowDraft',
  };

  return { auditEvent, draft };
}

export function buildPersonalAgentWorkflowDraftSave({
  actor,
  channel,
  contextScope,
  existingDrafts = [],
  externalSubmissionReceiptId,
  nodes,
  now = new Date(0).toISOString(),
  productionAgentId,
  requestedStatus = 'draft',
  title,
  trigger,
}: {
  actor: ChannelMember;
  channel: Channel;
  contextScope: ChannelWorkflowContextScope;
  existingDrafts?: PersonalAgentWorkflowDraft[];
  externalSubmissionReceiptId?: string;
  nodes: PersonalAgentWorkflowDraftNode[];
  now?: string;
  productionAgentId?: string;
  requestedStatus?: PersonalAgentWorkflowDraftStatus;
  title: string;
  trigger: string;
}): {
  auditEvent: AuditEvent;
  draft: PersonalAgentWorkflowDraft;
  validationErrors: PersonalAgentWorkflowDraftValidationError[];
} {
  const normalizedTitle = title.trim() || `${channel.name} 个人智能体草稿`;
  const normalizedTrigger = trigger.trim();
  const normalizedContextScope = normalizeWorkflowContextScope(contextScope) ?? {
    channelId: channel.id,
    permissionScope: [],
    sourceRefs: [],
  };
  const normalizedNodes = normalizePersonalAgentWorkflowDraftNodes(nodes);
  const normalizedProductionAgentId = productionAgentId?.trim();
  const canPublish = requestedStatus === 'published' && Boolean(normalizedProductionAgentId);
  const storedStatus: PersonalAgentWorkflowDraftStatus = canPublish ? 'published' : 'draft';
  const externalSubmissionStatus: PersonalAgentWorkflowDraftExternalSubmissionStatus =
    canPublish ? 'published' : externalSubmissionReceiptId ? 'submitted' : 'draft';
  const sourceRefs = uniqueStrings([
    `channel:${channel.id}`,
    `channel-member:${actor.id}`,
    ...normalizedContextScope.sourceRefs,
  ]);
  const draftId = `personal-agent-draft-${channel.id}-${compactDraftIdPart(normalizedTitle)}`;
  const existingDraft = existingDrafts.find((draft) => draft.id === draftId);
  const draft: PersonalAgentWorkflowDraft = {
    actorId: actor.id,
    channelId: channel.id,
    contextScope: normalizedContextScope,
    createdAt: existingDraft?.createdAt ?? now,
    externalSubmissionReceiptId,
    externalSubmissionStatus,
    id: draftId,
    nodes: normalizedNodes,
    productionAgentId: normalizedProductionAgentId,
    sourceRefs,
    status: storedStatus,
    title: normalizedTitle,
    trigger: normalizedTrigger,
    updatedAt: now,
  };
  const validation = validatePersonalAgentWorkflowDraft(draft);
  const validationErrors = validation.errors.filter(
    (error) => error.code !== 'missing_external_published_agent_id',
  );
  const auditEvent: AuditEvent = {
    id: `audit-personal-agent-draft-created-${draft.id}-${compactAuditIdPart(now)}`,
    action: 'personal_agent.draft_created',
    actor: actor.name,
    createdAt: now,
    metadata: {
      externalSubmissionStatus,
      nodeCount: normalizedNodes.length,
      nodeTypes: uniqueStrings(normalizedNodes.map((node) => node.type)),
      productionAgentId: normalizedProductionAgentId,
      requestedStatus,
      sourceRefs,
      storedStatus,
      validationErrorCodes: validationErrors.map((error) => error.code),
    },
    summary: `${actor.name}保存 ${normalizedTitle}。`,
    targetId: draft.id,
    targetType: 'PersonalAgentWorkflowDraft',
  };

  return {
    auditEvent,
    draft,
    validationErrors,
  };
}

const completedRunStatuses = new Set<ChannelWorkflowRunStatus>(['complete', 'workflow_error', 'canceled']);

type ChannelWorkflowInputVariables = Record<string, unknown>;
type ChannelWorkflowStepPostAction = NonNullable<ChannelWorkflowStepDetail['config']['postActions']>[number];

interface ChannelWorkflowConditionBranchDecision {
  branchId?: string;
  branchLabel?: string;
  matched: boolean;
  parentPath?: ChannelWorkflowConditionBranchPath;
  skippedStepLabels: string[];
  stepId: string;
  stepLabel: string;
  variableRef: string;
}

type ChannelWorkflowConditionBranch = NonNullable<ChannelWorkflowStepDetail['config']['conditionBranch']>;
type ChannelWorkflowNestedConditionBranch = NonNullable<ChannelWorkflowConditionBranch['nestedBranches']>[number];

const getCollectFormStepDetails = (draft: ChannelWorkflowDraft) =>
  (draft.stepDetails ?? []).filter((step) => step.type === 'collect_form' && step.config.form);

const getWorkflowStepIndexForDetail = (steps: string[], detail: ChannelWorkflowStepDetail) =>
  steps.findIndex((step) => step === detail.label || step.startsWith(`${detail.label}：`));

const workflowStepLabelMatches = (stepLabel: string, resultLabel: string) =>
  resultLabel === stepLabel || resultLabel.startsWith(`${stepLabel}：`);

const inputVariableToComparableString = (value: unknown) => {
  if (typeof value === 'string') {
    return value.trim();
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  return '';
};

const inputVariableToTemplateString = (value: unknown) => {
  if (typeof value === 'string') {
    return value;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  if (value === null || value === undefined) {
    return '';
  }

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

const normalizeWorkflowInputVariables = (inputVariables: ChannelWorkflowInputVariables): Record<string, string> =>
  Object.fromEntries(
    Object.entries(inputVariables)
      .map(([key, value]) => [key.trim(), inputVariableToTemplateString(value).trim()] as const)
      .filter(([key, value]) => key.length > 0 && value.length > 0),
  );

const evaluateWorkflowCondition = (
  condition: NonNullable<ChannelWorkflowStepDetail['config']['conditionBranch']>['condition'],
  inputVariables: ChannelWorkflowInputVariables,
) => {
  const rawValue = inputVariables[condition.variableRef];
  const actual = inputVariableToComparableString(rawValue);
  const expected = condition.value?.trim() ?? '';

  switch (condition.operator) {
    case 'exists':
      return actual.length > 0;
    case 'not_exists':
      return actual.length === 0;
    case 'contains':
      return actual.includes(expected);
    case 'not_equals':
      return actual !== expected;
    case 'greater_than':
      return Number(actual) > Number(expected);
    case 'less_than':
      return Number(actual) < Number(expected);
    case 'equals':
    default:
      return actual === expected;
  }
};

const evaluateWorkflowPostActionConditions = (
  action: ChannelWorkflowStepPostAction,
  inputVariables: ChannelWorkflowInputVariables,
) => (action.conditions ?? []).every((condition) => evaluateWorkflowCondition(condition, inputVariables));

const getWorkflowConditionBranchPathLabels = (
  branch: Pick<ChannelWorkflowConditionBranch, 'elseStepLabels' | 'thenStepLabels'>,
  path: ChannelWorkflowConditionBranchPath,
) => (path === 'then' ? branch.thenStepLabels : branch.elseStepLabels ?? []);

const getAllWorkflowNestedBranchStepLabels = (
  branches: ChannelWorkflowNestedConditionBranch[] = [],
): string[] =>
  uniqueStrings(
    branches.flatMap((branch) => [
      ...branch.thenStepLabels,
      ...(branch.elseStepLabels ?? []),
      ...getAllWorkflowNestedBranchStepLabels(branch.children),
    ]),
  );

const getInactiveWorkflowNestedBranchStepLabels = (
  branches: ChannelWorkflowNestedConditionBranch[] = [],
  activePath: ChannelWorkflowConditionBranchPath,
): string[] =>
  uniqueStrings(
    branches.flatMap((branch) =>
      branch.parentPath === activePath ? [] : getAllWorkflowNestedBranchStepLabels([branch]),
    ),
  );

const getWorkflowNestedConditionBranchDecisions = ({
  activeParentPath,
  branches = [],
  inputVariables,
  stepId,
  stepLabel,
}: {
  activeParentPath: ChannelWorkflowConditionBranchPath;
  branches?: ChannelWorkflowNestedConditionBranch[];
  inputVariables: ChannelWorkflowInputVariables;
  stepId: string;
  stepLabel: string;
}): ChannelWorkflowConditionBranchDecision[] =>
  branches.flatMap((branch) => {
    if (branch.parentPath !== activeParentPath) {
      return [];
    }

    const matched = evaluateWorkflowCondition(branch.condition, inputVariables);
    const activePath: ChannelWorkflowConditionBranchPath = matched ? 'then' : 'else';
    const inactivePath: ChannelWorkflowConditionBranchPath = matched ? 'else' : 'then';
    const skippedStepLabels = uniqueStrings([
      ...getWorkflowConditionBranchPathLabels(branch, inactivePath),
      ...getInactiveWorkflowNestedBranchStepLabels(branch.children, activePath),
    ]);

    return [
      {
        branchId: branch.id,
        branchLabel: branch.label,
        matched,
        parentPath: branch.parentPath,
        skippedStepLabels,
        stepId,
        stepLabel,
        variableRef: branch.condition.variableRef,
      },
      ...getWorkflowNestedConditionBranchDecisions({
        activeParentPath: activePath,
        branches: branch.children,
        inputVariables,
        stepId,
        stepLabel,
      }),
    ];
  });

const getWorkflowConditionBranchDecisions = (
  draft: ChannelWorkflowDraft,
  inputVariables: ChannelWorkflowInputVariables,
): ChannelWorkflowConditionBranchDecision[] =>
  (draft.stepDetails ?? []).flatMap((step) => {
    const branch = step.config.conditionBranch;

    if (step.type !== 'condition_branch' || !branch) {
      return [];
    }

    const matched = evaluateWorkflowCondition(branch.condition, inputVariables);
    const activePath: ChannelWorkflowConditionBranchPath = matched ? 'then' : 'else';
    const inactivePath: ChannelWorkflowConditionBranchPath = matched ? 'else' : 'then';
    const skippedStepLabels = uniqueStrings([
      ...getWorkflowConditionBranchPathLabels(branch, inactivePath),
      ...getInactiveWorkflowNestedBranchStepLabels(branch.nestedBranches, activePath),
    ]);

    return [
      {
        matched,
        skippedStepLabels,
        stepId: step.id,
        stepLabel: step.label,
        variableRef: branch.condition.variableRef,
      },
      ...getWorkflowNestedConditionBranchDecisions({
        activeParentPath: activePath,
        branches: branch.nestedBranches,
        inputVariables,
        stepId: step.id,
        stepLabel: step.label,
      }),
    ];
  });

const applyWorkflowConditionBranchDecisions = (
  stepResults: ChannelWorkflowRunStep[],
  decisions: ChannelWorkflowConditionBranchDecision[],
): ChannelWorkflowRunStep[] => {
  if (decisions.length === 0) {
    return stepResults;
  }

  const skippedStepLabels = uniqueStrings(decisions.flatMap((decision) => decision.skippedStepLabels));

  return stepResults.map((stepResult) => {
    if (!skippedStepLabels.some((stepLabel) => workflowStepLabelMatches(stepLabel, stepResult.step))) {
      return stepResult;
    }

    return {
      status: 'skipped',
      step: stepResult.step,
    };
  });
};

interface ChannelWorkflowStepTriggerDecision {
  matched: boolean;
  stepId: string;
  stepLabel: string;
  variableRefs: string[];
}

interface ChannelWorkflowStepValidationFailure {
  message: string;
  ruleId: string;
  ruleLabel: string;
  stepId: string;
  stepLabel: string;
  variableRef?: string;
}

type ChannelWorkflowStepJumpDirection = 'backward' | 'forward';

interface ChannelWorkflowStepJumpDecision {
  blockedByMaxJumpCount?: boolean;
  direction: ChannelWorkflowStepJumpDirection;
  jumpCount: number;
  matched: boolean;
  maxJumpCount: number;
  ruleId: string;
  ruleLabel: string;
  skippedStepLabels: string[];
  sourceStepId: string;
  sourceStepLabel: string;
  targetStepLabel: string;
  variableRef?: string;
}

const DEFAULT_WORKFLOW_STEP_JUMP_COUNT = 1;
const WORKFLOW_STEP_TRANSITION_LIMIT = 200;

const getWorkflowStepDetailForResult = (draft: ChannelWorkflowDraft, stepResult: ChannelWorkflowRunStep) =>
  (draft.stepDetails ?? []).find((step) => workflowStepLabelMatches(step.label, stepResult.step));

const evaluateWorkflowStepValidationRule = (
  rule: NonNullable<ChannelWorkflowStepDetail['config']['validationRules']>[number],
  inputVariables: ChannelWorkflowInputVariables,
) => {
  if (rule.type === 'required_variable') {
    return Boolean(rule.variableRef && inputVariableToComparableString(inputVariables[rule.variableRef]).length > 0);
  }

  return rule.condition ? evaluateWorkflowCondition(rule.condition, inputVariables) : true;
};

const getWorkflowStepValidationFailureMessage = (
  rule: NonNullable<ChannelWorkflowStepDetail['config']['validationRules']>[number],
) => rule.message?.trim() || (rule.variableRef ? `${rule.label || rule.variableRef}不能为空。` : `${rule.label}未通过。`);

const evaluateWorkflowStepJumpRule = (
  rule: NonNullable<ChannelWorkflowStepDetail['config']['jumpRules']>[number],
  inputVariables: ChannelWorkflowInputVariables,
) => (rule.condition ? evaluateWorkflowCondition(rule.condition, inputVariables) : true);

const getWorkflowStepResultIndexByLabel = (stepResults: ChannelWorkflowRunStep[], stepLabel: string) =>
  stepResults.findIndex((stepResult) => workflowStepLabelMatches(stepLabel, stepResult.step));

const getWorkflowStepJumpDirection = (
  sourceStepIndex: number,
  targetStepIndex: number,
): ChannelWorkflowStepJumpDirection => (targetStepIndex > sourceStepIndex ? 'forward' : 'backward');

const getWorkflowStepJumpLimit = (
  rule: NonNullable<ChannelWorkflowStepDetail['config']['jumpRules']>[number],
) => rule.maxJumpCount ?? DEFAULT_WORKFLOW_STEP_JUMP_COUNT;

const applyWorkflowStepJumpSkips = (
  stepResults: ChannelWorkflowRunStep[],
  skippedStepIndexes: Set<number>,
): ChannelWorkflowRunStep[] =>
  stepResults.map((stepResult, index) => {
    if (!skippedStepIndexes.has(index) || stepResult.status !== 'complete') {
      return stepResult;
    }

    return {
      status: 'skipped',
      step: stepResult.step,
    };
  });

const applyWorkflowStepLifecycleRules = ({
  draft,
  inputVariables,
  stepResults,
}: {
  draft: ChannelWorkflowDraft;
  inputVariables: ChannelWorkflowInputVariables;
  stepResults: ChannelWorkflowRunStep[];
}): {
  failureReason?: string;
  jumpDecisions: ChannelWorkflowStepJumpDecision[];
  stepResults: ChannelWorkflowRunStep[];
  triggerDecisions: ChannelWorkflowStepTriggerDecision[];
  validationFailures: ChannelWorkflowStepValidationFailure[];
} => {
  const triggerDecisions: ChannelWorkflowStepTriggerDecision[] = [];
  const triggerAppliedStepResults = stepResults.map((stepResult) => {
    if (stepResult.status !== 'complete') {
      return stepResult;
    }

    const step = getWorkflowStepDetailForResult(draft, stepResult);
    const triggerConditions = step?.config.triggerConditions ?? [];

    if (!step || triggerConditions.length === 0) {
      return stepResult;
    }

    const matched = triggerConditions.every((condition) => evaluateWorkflowCondition(condition, inputVariables));
    triggerDecisions.push({
      matched,
      stepId: step.id,
      stepLabel: step.label,
      variableRefs: uniqueStrings(triggerConditions.map((condition) => condition.variableRef)),
    });

    return matched
      ? stepResult
      : {
          status: 'skipped' as const,
          step: stepResult.step,
        };
  });
  const validationFailures: ChannelWorkflowStepValidationFailure[] = [];
  const jumpDecisions: ChannelWorkflowStepJumpDecision[] = [];
  const routedStepResults: ChannelWorkflowRunStep[] = [...triggerAppliedStepResults];
  const skippedByJumpIndexes = new Set<number>();
  const jumpCountsByRuleKey = new Map<string, number>();
  let blockedStepIndex = -1;
  let lifecycleFailureReason: string | undefined;
  let stepIndex = 0;
  let transitionCount = 0;

  while (stepIndex < routedStepResults.length) {
    transitionCount += 1;

    if (transitionCount > WORKFLOW_STEP_TRANSITION_LIMIT) {
      lifecycleFailureReason = '工作流程跳转次数超过安全上限。';
      blockedStepIndex = stepIndex;
      break;
    }

    const stepResult = routedStepResults[stepIndex];

    if (stepResult.status !== 'complete') {
      stepIndex += 1;
      continue;
    }

    skippedByJumpIndexes.delete(stepIndex);
    const step = getWorkflowStepDetailForResult(draft, stepResult);
    const failedRule = (step?.config.validationRules ?? []).find(
      (rule) => !evaluateWorkflowStepValidationRule(rule, inputVariables),
    );

    if (!step) {
      stepIndex += 1;
      continue;
    }

    if (failedRule) {
      validationFailures.push({
        message: getWorkflowStepValidationFailureMessage(failedRule),
        ruleId: failedRule.id,
        ruleLabel: failedRule.label,
        stepId: step.id,
        stepLabel: step.label,
        ...(failedRule.variableRef ? { variableRef: failedRule.variableRef } : {}),
      });
      blockedStepIndex = stepIndex;
      break;
    }

    const matchedJumpRule = (step.config.jumpRules ?? []).find((rule) =>
      evaluateWorkflowStepJumpRule(rule, inputVariables),
    );

    if (!matchedJumpRule) {
      stepIndex += 1;
      continue;
    }

    const targetStepIndex = getWorkflowStepResultIndexByLabel(routedStepResults, matchedJumpRule.targetStepLabel);

    if (targetStepIndex < 0 || targetStepIndex === stepIndex) {
      stepIndex += 1;
      continue;
    }

    const direction = getWorkflowStepJumpDirection(stepIndex, targetStepIndex);
    const maxJumpCount = getWorkflowStepJumpLimit(matchedJumpRule);
    const jumpRuleKey = `${step.id}:${matchedJumpRule.id}`;
    const jumpCount = jumpCountsByRuleKey.get(jumpRuleKey) ?? 0;

    if (jumpCount >= maxJumpCount) {
      jumpDecisions.push({
        blockedByMaxJumpCount: true,
        direction,
        jumpCount,
        matched: true,
        maxJumpCount,
        ruleId: matchedJumpRule.id,
        ruleLabel: matchedJumpRule.label,
        skippedStepLabels: [],
        sourceStepId: step.id,
        sourceStepLabel: step.label,
        targetStepLabel: matchedJumpRule.targetStepLabel,
        ...(matchedJumpRule.condition ? { variableRef: matchedJumpRule.condition.variableRef } : {}),
      });
      stepIndex += 1;
      continue;
    }

    const nextJumpCount = jumpCount + 1;
    jumpCountsByRuleKey.set(jumpRuleKey, nextJumpCount);
    const skippedStepLabels: string[] = [];

    if (direction === 'forward') {
      for (let skippedIndex = stepIndex + 1; skippedIndex < targetStepIndex; skippedIndex += 1) {
        if (routedStepResults[skippedIndex].status === 'complete') {
          skippedByJumpIndexes.add(skippedIndex);
          skippedStepLabels.push(routedStepResults[skippedIndex].step);
        }
      }
    }

    skippedByJumpIndexes.delete(targetStepIndex);
    jumpDecisions.push({
      direction,
      jumpCount: nextJumpCount,
      matched: true,
      maxJumpCount,
      ruleId: matchedJumpRule.id,
      ruleLabel: matchedJumpRule.label,
      skippedStepLabels,
      sourceStepId: step.id,
      sourceStepLabel: step.label,
      targetStepLabel: matchedJumpRule.targetStepLabel,
      ...(matchedJumpRule.condition ? { variableRef: matchedJumpRule.condition.variableRef } : {}),
    });
    stepIndex = targetStepIndex;
  }

  const jumpAppliedStepResults = applyWorkflowStepJumpSkips(routedStepResults, skippedByJumpIndexes);

  if (blockedStepIndex < 0) {
    return {
      jumpDecisions,
      stepResults: jumpAppliedStepResults,
      triggerDecisions,
      validationFailures,
    };
  }

  const failure = validationFailures[0];
  const failureMessage = failure?.message ?? lifecycleFailureReason ?? '工作流程运行失败。';

  return {
    failureReason: failureMessage,
    jumpDecisions,
    stepResults: jumpAppliedStepResults.map((stepResult, index) => {
      if (index === blockedStepIndex) {
        return {
          error: failureMessage,
          status: 'blocked' as const,
          step: stepResult.step,
        };
      }

      if (index > blockedStepIndex && stepResult.status === 'complete') {
        return {
          status: 'pending' as const,
          step: stepResult.step,
        };
      }

      return stepResult;
    }),
    triggerDecisions,
    validationFailures,
  };
};

const buildStepResults = ({
  awaitingStepIndex,
  failureReason,
  now,
  status,
  steps,
}: {
  awaitingStepIndex?: number;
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
      if (typeof awaitingStepIndex === 'number' && awaitingStepIndex >= 0) {
        if (index < awaitingStepIndex) {
          return { completedAt: now, status: 'complete', step };
        }

        if (index === awaitingStepIndex) {
          return { status: 'awaiting_user_action', step };
        }

        return { status: 'skipped', step };
      }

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
  inputVariables = {},
  now = new Date(0).toISOString(),
  status = 'complete',
}: {
  actor: ChannelMember;
  draft: ChannelWorkflowDraft;
  existingRuns: ChannelWorkflowRun[];
  failureReason?: string;
  inputVariables?: ChannelWorkflowInputVariables;
  now?: string;
  status?: ChannelWorkflowRunStatus;
}): { auditEvent: AuditEvent; run: ChannelWorkflowRun } {
  const requestedStatus: ChannelWorkflowRunStatus = status;
  const collectFormSteps = getCollectFormStepDetails(draft);
  const normalizedStatus: ChannelWorkflowRunStatus =
    requestedStatus === 'complete' && collectFormSteps.length > 0 ? 'awaiting_user_action' : requestedStatus;
  const normalizedFailureReason =
    normalizedStatus === 'workflow_error' ? failureReason?.trim() || '工作流程运行失败。' : undefined;
  const sourceRefs = [`channel:${draft.channelId}`, `channel-workflow-draft:${draft.id}`];
  const awaitingFormStep = normalizedStatus === 'awaiting_user_action' ? collectFormSteps[0] : undefined;
  const awaitingStepIndex = awaitingFormStep
    ? getWorkflowStepIndexForDetail(draft.steps, awaitingFormStep)
    : undefined;
  const stepTypes = uniqueStrings((draft.stepDetails ?? []).map((step) => step.type));
  const normalizedInputVariables = normalizeWorkflowInputVariables(inputVariables);
  const conditionBranchDecisions =
    normalizedStatus === 'complete' ? getWorkflowConditionBranchDecisions(draft, inputVariables) : [];
  const jumpRuleVariableRefs = (draft.stepDetails ?? []).flatMap((step) =>
    (step.config.jumpRules ?? []).flatMap((rule) => rule.condition?.variableRef ?? []),
  );
  const inputVariableRefs = uniqueStrings([
    ...Object.keys(normalizedInputVariables),
    ...conditionBranchDecisions.map((decision) => decision.variableRef),
    ...jumpRuleVariableRefs,
  ]);
  const formTitles = uniqueStrings(
    collectFormSteps.flatMap((step) => (step.config.form?.title ? [step.config.form.title] : [])),
  );
  const baseStepResults = applyWorkflowConditionBranchDecisions(
    buildStepResults({
      awaitingStepIndex,
      failureReason: normalizedFailureReason,
      now,
      status: normalizedStatus,
      steps: draft.steps,
    }),
    conditionBranchDecisions,
  );
  const lifecycleResult =
    normalizedStatus === 'complete'
      ? applyWorkflowStepLifecycleRules({
          draft,
          inputVariables: normalizedInputVariables,
          stepResults: baseStepResults,
        })
      : {
          jumpDecisions: [],
          stepResults: baseStepResults,
          triggerDecisions: [],
          validationFailures: [],
        };
  const lifecycleFailureReason = lifecycleResult.failureReason;
  const finalStatus: ChannelWorkflowRunStatus = lifecycleFailureReason ? 'workflow_error' : normalizedStatus;
  const finalFailureReason = lifecycleFailureReason ?? normalizedFailureReason;
  const run: ChannelWorkflowRun = {
    id: `workflow-run-${draft.id}-${existingRuns.length + 1}-${compactAuditIdPart(now)}`,
    actorId: actor.id,
    channelId: draft.channelId,
    completedAt: lifecycleFailureReason ? undefined : completedRunStatuses.has(finalStatus) ? now : undefined,
    draftId: draft.id,
    failureReason: finalFailureReason,
    inputVariables: Object.keys(normalizedInputVariables).length > 0 ? normalizedInputVariables : undefined,
    retryAvailable: finalStatus === 'workflow_error',
    retryCount: 0,
    sourceRefs,
    startedAt: now,
    status: finalStatus,
    stepResults: lifecycleResult.stepResults,
    title: draft.title,
    trigger: draft.trigger,
  };
  const auditEvent: AuditEvent = {
    id: `audit-channel-workflow-run-recorded-${run.id}`,
    action: 'channel_workflow.run_recorded',
    actor: actor.name,
    createdAt: now,
    metadata: {
      ...(awaitingFormStep ? { awaitingFormStepIds: [awaitingFormStep.id] } : {}),
      ...(conditionBranchDecisions.length > 0 ? { conditionBranchDecisions } : {}),
      failureReason: finalFailureReason,
      ...(formTitles.length > 0 ? { formTitles } : {}),
      ...(inputVariableRefs.length > 0 ? { inputVariableRefs } : {}),
      ...(lifecycleResult.triggerDecisions.length > 0
        ? { stepTriggerDecisions: lifecycleResult.triggerDecisions }
        : {}),
      ...(lifecycleResult.jumpDecisions.length > 0 ? { stepJumpDecisions: lifecycleResult.jumpDecisions } : {}),
      ...(lifecycleResult.validationFailures.length > 0
        ? { validationFailures: lifecycleResult.validationFailures }
        : {}),
      ...(requestedStatus !== normalizedStatus ? { requestedStatus } : {}),
      sourceRefs,
      status: finalStatus,
      ...(stepTypes.length > 0 ? { stepTypes } : {}),
      stepCount: draft.steps.length,
      trigger: draft.trigger,
    },
    summary:
      finalStatus === 'workflow_error'
        ? `${actor.name}记录 ${draft.title} 运行失败。`
        : `${actor.name}记录 ${draft.title} 运行状态：${finalStatus}。`,
    targetId: run.id,
    targetType: 'ChannelWorkflowRun',
  };

  return { auditEvent, run };
}

export interface ChannelWorkflowSendMessageEffect {
  content: string;
  sourceRefs: string[];
  stepId: string;
  workflowActions?: ChannelWorkflowStepDetail['config']['buttons'];
}

const channelWorkflowVariablePattern = /\{\{\s*([a-zA-Z0-9_.:-]+)\s*\}\}/g;

const buildChannelWorkflowLink = (draft: ChannelWorkflowDraft) =>
  `signalhub://channels/${draft.channelId}/workflows/${draft.id}`;

const renderChannelWorkflowTemplate = (template: string, variables: Record<string, string>) =>
  template
    .replace(channelWorkflowVariablePattern, (_match, variableName: string) => variables[variableName] ?? '')
    .trim();

export function buildChannelWorkflowSendMessageEffects({
  afterStepId,
  actor,
  channel,
  draft,
  formResponse,
  run,
}: {
  afterStepId?: string;
  actor: ChannelMember;
  channel: Channel;
  draft: ChannelWorkflowDraft;
  formResponse?: ChannelWorkflowFormResponse;
  run: ChannelWorkflowRun;
}): ChannelWorkflowSendMessageEffect[] {
  const stepDetails = draft.stepDetails ?? [];
  const afterStepIndex = afterStepId ? stepDetails.findIndex((step) => step.id === afterStepId) : -1;
  const formResponseVariables = formResponse
    ? {
        form_response_summary: formResponse.answers.map((answer) => `${answer.label}：${answer.value}`).join('\n'),
        form_submitter: formResponse.respondentName,
        form_title: formResponse.formTitle,
        ...Object.fromEntries(formResponse.answers.map((answer) => [`form:${answer.questionId}`, answer.value])),
      }
    : {};

  return stepDetails.flatMap((step, index) => {
    if (afterStepId && (afterStepIndex < 0 || index <= afterStepIndex)) {
      return [];
    }

    if (step.type !== 'send_message') {
      return [];
    }

    const hasOpenPreviousBlockingStep = stepDetails.slice(Math.max(afterStepIndex, -1) + 1, index).some((previousStep) => {
      if (previousStep.type === 'send_message') {
        return false;
      }

      const previousStepResult = run.stepResults.find((stepResult) =>
        workflowStepLabelMatches(previousStep.label, stepResult.step),
      );

      return previousStepResult
        ? previousStepResult.status !== 'complete' && previousStepResult.status !== 'skipped'
        : false;
    });

    if (hasOpenPreviousBlockingStep) {
      return [];
    }

    if (
      run.stepResults.some(
        (stepResult) =>
          workflowStepLabelMatches(step.label, stepResult.step) && stepResult.status === 'skipped',
      )
    ) {
      return [];
    }

    const messageTemplate = step.config.message?.trim() ?? '';
    if (!messageTemplate) {
      return [];
    }

    const variables: Record<string, string> = {
      ...(run.inputVariables ?? {}),
      channel_name: channel.name,
      ...formResponseVariables,
      trigger_user: actor.name,
      workflow_link: buildChannelWorkflowLink(draft),
    };
    const content = renderChannelWorkflowTemplate(messageTemplate, variables);

    if (!content) {
      return [];
    }

    return [
      {
        content,
        sourceRefs: uniqueStrings([
          ...run.sourceRefs,
          `channel:${draft.channelId}`,
          `channel-member:${actor.id}`,
          `channel-workflow-draft:${draft.id}`,
          ...(formResponse ? [`channel-workflow-form-response:${formResponse.id}`] : []),
          `channel-workflow-run:${run.id}`,
          `channel-workflow-step:${step.id}`,
        ]),
        stepId: step.id,
        workflowActions: step.config.buttons ?? [],
      },
    ];
  });
}

export interface ChannelWorkflowPostActionMessageEffect {
  actionId: string;
  actionLabel: string;
  content: string;
  sourceRefs: string[];
  stepId: string;
}

export interface ChannelWorkflowPostActionRunEffect {
  actionId: string;
  actionLabel: string;
  inputVariables?: Record<string, string>;
  sourceRefs: string[];
  stepId: string;
  targetWorkflowDraftId: string;
}

export interface ChannelWorkflowPostActionRewriteEffect {
  actionId: string;
  actionLabel: string;
  previousValue?: string;
  sourceRefs: string[];
  stepId: string;
  targetVariableRef: string;
  value: string;
}

export function buildChannelWorkflowPostActionEffects({
  actor,
  channel,
  draft,
  run,
}: {
  actor: ChannelMember;
  channel: Channel;
  draft: ChannelWorkflowDraft;
  run: ChannelWorkflowRun;
}): {
  messageEffects: ChannelWorkflowPostActionMessageEffect[];
  rewriteEffects: ChannelWorkflowPostActionRewriteEffect[];
  runEffects: ChannelWorkflowPostActionRunEffect[];
} {
  const stepDetails = draft.stepDetails ?? [];
  const buildVariables = (step: ChannelWorkflowStepDetail): Record<string, string> => ({
    ...(run.inputVariables ?? {}),
    channel_name: channel.name,
    trigger_user: actor.name,
    'workflow.run_id': run.id,
    'workflow.step_id': step.id,
    'workflow.step_label': step.label,
    workflow_link: buildChannelWorkflowLink(draft),
  });
  const buildSourceRefs = (step: ChannelWorkflowStepDetail, actionId: string) =>
    uniqueStrings([
      ...run.sourceRefs,
      `channel:${draft.channelId}`,
      `channel-member:${actor.id}`,
      `channel-workflow-draft:${draft.id}`,
      `channel-workflow-run:${run.id}`,
      `channel-workflow-step:${step.id}`,
      `channel-workflow-post-action:${actionId}`,
    ]);
  const messageEffects: ChannelWorkflowPostActionMessageEffect[] = [];
  const rewriteEffects: ChannelWorkflowPostActionRewriteEffect[] = [];
  const runEffects: ChannelWorkflowPostActionRunEffect[] = [];

  for (const step of stepDetails) {
    const stepResult = run.stepResults.find((candidate) => workflowStepLabelMatches(step.label, candidate.step));

    if (stepResult?.status !== 'complete') {
      continue;
    }

    const variables = buildVariables(step);

    for (const action of step.config.postActions ?? []) {
      if (!evaluateWorkflowPostActionConditions(action, variables)) {
        continue;
      }

      const sourceRefs = buildSourceRefs(step, action.id);

      if (action.type === 'rewrite_variable' && action.targetVariableRef) {
        const previousRawValue = variables[action.targetVariableRef];
        const previousValue =
          previousRawValue === undefined ? undefined : inputVariableToTemplateString(previousRawValue);
        const value = renderChannelWorkflowTemplate(action.value ?? '', variables);

        variables[action.targetVariableRef] = value;
        rewriteEffects.push({
          actionId: action.id,
          actionLabel: action.label,
          ...(previousValue !== undefined ? { previousValue } : {}),
          sourceRefs,
          stepId: step.id,
          targetVariableRef: action.targetVariableRef,
          value,
        });

        continue;
      }

      if (action.type === 'send_message') {
        const content = renderChannelWorkflowTemplate(action.message ?? '', variables);

        if (content) {
          messageEffects.push({
            actionId: action.id,
            actionLabel: action.label,
            content,
            sourceRefs,
            stepId: step.id,
          });
        }

        continue;
      }

      if (action.type === 'run_workflow' && action.targetWorkflowDraftId) {
        const inputVariables = action.inputVariables
          ? Object.fromEntries(
              Object.entries(action.inputVariables)
                .map(([key, value]) => [key, renderChannelWorkflowTemplate(value, variables)] as const)
                .filter(([key, value]) => key.length > 0 && value.length > 0),
            )
          : undefined;

        runEffects.push({
          actionId: action.id,
          actionLabel: action.label,
          ...(inputVariables && Object.keys(inputVariables).length > 0 ? { inputVariables } : {}),
          sourceRefs,
          stepId: step.id,
          targetWorkflowDraftId: action.targetWorkflowDraftId,
        });
      }
    }
  }

  return {
    messageEffects,
    rewriteEffects,
    runEffects,
  };
}

export interface ChannelWorkflowFormAnswerInput {
  questionId: string;
  value: string;
}

export function buildChannelWorkflowFormResponseMessageContent(response: ChannelWorkflowFormResponse) {
  const answerLines = response.answers.map((answer) => `${answer.label}：${answer.value}`);

  return [`${response.formTitle} 已提交：`, ...answerLines].join('\n');
}

export function submitChannelWorkflowFormResponse({
  actor,
  answers,
  draft,
  generatedMessageId,
  now = new Date(0).toISOString(),
  run,
  stepId,
}: {
  actor: ChannelMember;
  answers: ChannelWorkflowFormAnswerInput[];
  draft: ChannelWorkflowDraft;
  generatedMessageId?: string;
  now?: string;
  run: ChannelWorkflowRun;
  stepId?: string;
}): { auditEvent: AuditEvent; formResponse: ChannelWorkflowFormResponse; run: ChannelWorkflowRun } {
  if (run.status !== 'awaiting_user_action') {
    throw new Error('Only workflow runs waiting for user action can receive form responses.');
  }

  const formStep =
    getCollectFormStepDetails(draft).find((step) => step.id === stepId) ?? getCollectFormStepDetails(draft)[0];

  if (!formStep?.config.form) {
    throw new Error('Workflow form step was not found.');
  }

  const answersByQuestionId = new Map(
    answers
      .map((answer) => [answer.questionId.trim(), answer.value.trim()] as const)
      .filter(([questionId]) => questionId),
  );
  const normalizedAnswers = formStep.config.form.questions.flatMap<ChannelWorkflowFormAnswer>((question) => {
    const value = answersByQuestionId.get(question.id)?.trim() ?? '';

    if (!value) {
      if (question.required) {
        throw new Error(`Required form question ${question.id} is missing an answer.`);
      }

      return [];
    }

    return [
      {
        label: question.label,
        questionId: question.id,
        value,
      },
    ];
  });
  const sourceRefs = uniqueStrings([
    `channel:${draft.channelId}`,
    `channel-member:${actor.id}`,
    `channel-workflow-draft:${draft.id}`,
    `channel-workflow-run:${run.id}`,
    `channel-workflow-step:${formStep.id}`,
  ]);
  const formResponse: ChannelWorkflowFormResponse = {
    id: `workflow-form-response-${run.id}-${formStep.id}-${compactAuditIdPart(now)}`,
    answers: normalizedAnswers,
    formTitle: formStep.config.form.title,
    ...(generatedMessageId ? { generatedMessageId } : {}),
    respondentId: actor.id,
    respondentName: actor.name,
    sourceRefs,
    stepId: formStep.id,
    submittedAt: now,
  };
  const formStepDetailIndex = (draft.stepDetails ?? []).findIndex((step) => step.id === formStep.id);
  const continuationStepLabels = uniqueStrings(
    (draft.stepDetails ?? [])
      .filter((step, index) => formStepDetailIndex >= 0 && index > formStepDetailIndex && step.type === 'send_message')
      .flatMap((step) => {
        const matchingStepLabels = draft.steps.filter(
          (candidate) => candidate === step.label || candidate.startsWith(`${step.label}：`),
        );

        return matchingStepLabels.length > 0 ? matchingStepLabels : [step.label];
      }),
  );
  const completedRun: ChannelWorkflowRun = {
    ...run,
    completedAt: now,
    failureReason: undefined,
    formResponses: [formResponse, ...(run.formResponses ?? []).filter((response) => response.id !== formResponse.id)],
    retryAvailable: false,
    status: 'complete',
    stepResults: run.stepResults.map((stepResult) => {
      if (stepResult.status === 'awaiting_user_action' || continuationStepLabels.includes(stepResult.step)) {
        return {
          completedAt: now,
          status: 'complete',
          step: stepResult.step,
        };
      }

      return stepResult;
    }),
  };
  const auditEvent: AuditEvent = {
    id: `audit-channel-workflow-form-submitted-${formResponse.id}`,
    action: 'channel_workflow.form_submitted',
    actor: actor.name,
    createdAt: now,
    metadata: {
      answerCount: normalizedAnswers.length,
      formTitle: formResponse.formTitle,
      ...(generatedMessageId ? { generatedMessageId } : {}),
      sourceRefs,
      stepId: formStep.id,
    },
    summary: `${actor.name}提交 ${draft.title} 的表单：${formResponse.formTitle}。`,
    targetId: run.id,
    targetType: 'ChannelWorkflowRun',
  };

  return { auditEvent, formResponse, run: completedRun };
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
