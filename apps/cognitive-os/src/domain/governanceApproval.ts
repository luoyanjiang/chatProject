import {
  inviteHumanMemberToChannel,
  removeChannelMemberFromChannel,
  updateChannelAiRole,
  updateChannelMemberRole,
  type ChannelParticipantMutationResult,
} from './channelParticipants';
import type { CognitiveOsSnapshot } from './mockApi';
import { buildWorkspaceUsersFromChannelMembers } from './identityAccess';
import { transitionActionItem } from './selectors';
import type { AuditEvent, ChannelMember, ChannelMessage } from './types';
import { transitionWorkflowOutboxItem, type WorkflowOutboxItem } from './workflowOutbox';

export type GovernanceApprovalDecision = 'approve' | 'reject';

export interface ApplyGovernanceApprovalDecisionInput {
  actorId: string;
  actorOverride?: ChannelMember;
  decision: GovernanceApprovalDecision;
  now: string;
  outboxItemId: string;
  rejectionReason?: string;
  snapshot: CognitiveOsSnapshot;
}

export interface ApplyGovernanceApprovalDecisionResult {
  auditEvents: AuditEvent[];
  message?: ChannelMessage;
  snapshot: CognitiveOsSnapshot;
  outboxItem: WorkflowOutboxItem;
}

const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const payloadText = (payload: Record<string, unknown>, key: string) =>
  typeof payload[key] === 'string' ? payload[key] : undefined;

const payloadRecord = (payload: Record<string, unknown>, key: string) =>
  payload[key] && typeof payload[key] === 'object' && !Array.isArray(payload[key])
    ? (payload[key] as Record<string, unknown>)
    : {};

const pushAuditEvents = (current: AuditEvent[], events: AuditEvent[]) =>
  [...events, ...current.filter((event) => events.every((nextEvent) => nextEvent.id !== event.id))].slice(0, 50);

const replaceOutboxItem = (items: WorkflowOutboxItem[], nextItem: WorkflowOutboxItem) =>
  items.map((item) => (item.id === nextItem.id ? nextItem : item));

const actionApprovalTargetId = (item: WorkflowOutboxItem) =>
  payloadText(item.payload, 'actionId') ?? item.sourceId;

const applyActionApprovalToRelatedAgentRuns = (
  items: WorkflowOutboxItem[],
  approvalItem: WorkflowOutboxItem,
  decision: GovernanceApprovalDecision,
  now: string,
  rejectionReason?: string,
) => {
  const actionId = actionApprovalTargetId(approvalItem);

  return items.map((item) => {
    const itemActionId = payloadText(item.payload, 'actionId') ?? item.sourceId;
    const isRelatedAgentRun =
      item.kind === 'agent_run' && item.sourceType === 'ActionItem' && itemActionId === actionId;

    if (!isRelatedAgentRun) {
      return item;
    }

    if (decision === 'approve' && item.status === 'blocked') {
      return transitionWorkflowOutboxItem(item, 'retry', now, '人工审批通过，放行 Agent 调研任务');
    }

    if (decision === 'reject' && item.status !== 'succeeded' && item.status !== 'dead_letter') {
      const message = rejectionReason ? `人工审批已拒绝：${rejectionReason}` : '人工审批已拒绝';

      return {
        ...item,
        status: 'dead_letter' as const,
        updatedAt: now,
        completedAt: now,
        deadLetteredAt: now,
        lastErrorMessage: message,
        blockedReason: {
          code: 'policy_block' as const,
          message,
        },
        payload: {
          ...item.payload,
          approvalDecision: 'rejected',
          ...(rejectionReason ? { rejectionReason } : {}),
        },
      };
    }

    return item;
  });
};

const appendReviewPayload = (
  item: WorkflowOutboxItem,
  input: {
    actor: ChannelMember;
    decision: GovernanceApprovalDecision;
    now: string;
    rejectionReason?: string;
  },
) => ({
  ...item,
  payload: {
    ...item.payload,
    approvalDecision: input.decision === 'approve' ? 'approved' : 'rejected',
    reviewedAt: input.now,
    reviewedBy: input.actor.name,
    reviewedById: input.actor.id,
    ...(input.rejectionReason ? { rejectionReason: input.rejectionReason } : {}),
  },
});

const buildApprovalAuditEvent = ({
  actor,
  decision,
  item,
  now,
  rejectionReason,
}: {
  actor: ChannelMember;
  decision: GovernanceApprovalDecision;
  item: WorkflowOutboxItem;
  now: string;
  rejectionReason?: string;
}): AuditEvent => {
  const targetId = payloadText(item.payload, 'targetId') ?? item.sourceId;
  const targetType = payloadText(item.payload, 'targetType') ?? 'ChannelMember';
  const auditTargetType =
    item.sourceType === 'KnowledgeInteractionRecord'
      ? 'KnowledgeInteractionRecord'
      : item.sourceType === 'ActionItem'
        ? 'ActionItem'
        : item.sourceType === 'ChannelWorkflowDraft'
          ? 'ChannelWorkflowDraft'
      : targetType === 'ChannelMember'
        ? 'ChannelMember'
        : 'Channel';
  const actionLabel = decision === 'approve' ? '批准' : '拒绝';

  return {
    id: `audit-${item.id}-${decision}-${compactTimestamp(now)}`,
    action: decision === 'approve' ? 'governance.approval_approved' : 'governance.approval_rejected',
    actor: actor.name,
    targetId,
    targetType: auditTargetType,
    summary:
      decision === 'approve'
        ? `${actor.name} ${actionLabel}${item.summary}`
        : `${actor.name} ${actionLabel}${item.summary}${rejectionReason ? `：${rejectionReason}` : ''}`,
    createdAt: now,
  };
};

const supportedApprovalSourceTypes = new Set<WorkflowOutboxItem['sourceType']>([
  'ActionItem',
  'ChannelWorkflowDraft',
  'GovernanceDecision',
  'KnowledgeInteractionRecord',
]);

const applyActionItemReview = (
  snapshot: CognitiveOsSnapshot,
  item: WorkflowOutboxItem,
  actor: ChannelMember,
  decision: GovernanceApprovalDecision,
  now: string,
  rejectionReason?: string,
): {
  auditEvent: AuditEvent;
  snapshot: CognitiveOsSnapshot;
} => {
  const actionId = payloadText(item.payload, 'actionId') ?? item.sourceId;
  const action = snapshot.actions.find((record) => record.id === actionId);

  if (!action) {
    throw new Error('Action approval target was not found.');
  }

  const result = transitionActionItem(action, decision, actor.name, { rejectionReason });
  const auditEvent: AuditEvent = {
    ...result.auditEvent,
    id: `audit-${item.id}-action-${decision}-${compactTimestamp(now)}`,
    createdAt: now,
  };

  return {
    auditEvent,
    snapshot: {
      ...snapshot,
      actions: snapshot.actions.map((record) => (record.id === action.id ? result.item : record)),
    },
  };
};

const applyKnowledgeInteractionReview = (
  snapshot: CognitiveOsSnapshot,
  item: WorkflowOutboxItem,
  decision: GovernanceApprovalDecision,
  now: string,
): CognitiveOsSnapshot => {
  const interaction = snapshot.knowledgeInteractionRecords.find((record) => record.id === item.sourceId);
  const signalId = payloadText(item.payload, 'signalId');

  if (!interaction) {
    throw new Error('Knowledge interaction approval target was not found.');
  }

  return {
    ...snapshot,
    knowledgeInteractionRecords: snapshot.knowledgeInteractionRecords.map((record) =>
      record.id === interaction.id
        ? {
            ...record,
            status: decision === 'approve' ? 'approved' : 'rejected',
            updatedAt: now,
          }
        : record,
    ),
    signals: signalId
      ? snapshot.signals.map((signal) =>
          signal.id === signalId
            ? {
                ...signal,
                status: decision === 'approve' ? 'triaged' : 'dismissed',
                updatedAt: now,
              }
            : signal,
        )
      : snapshot.signals,
  };
};

const applyChannelWorkflowPublishReview = (
  snapshot: CognitiveOsSnapshot,
  item: WorkflowOutboxItem,
  actor: ChannelMember,
  decision: GovernanceApprovalDecision,
  now: string,
): CognitiveOsSnapshot => {
  const draftId = payloadText(item.payload, 'targetId') ?? item.sourceId;
  const draft = snapshot.channelWorkflowDrafts.find((candidate) => candidate.id === draftId);

  if (!draft) {
    throw new Error('Workflow draft approval target was not found.');
  }

  const nextDraft = {
    ...draft,
    approval: {
      ...(draft.approval ?? {
        requiredApproverRole: payloadText(item.payload, 'requiredRole') === 'super_admin' ? 'super_admin' : 'channel_admin',
        status: 'pending' as const,
      }),
      decidedAt: now,
      decidedBy: actor.id,
      status: decision === 'approve' ? ('approved' as const) : ('rejected' as const),
    },
    status: decision === 'approve' ? ('published' as const) : ('draft' as const),
    updatedAt: now,
  };

  return {
    ...snapshot,
    channelWorkflowDrafts: [
      nextDraft,
      ...snapshot.channelWorkflowDrafts.filter((candidate) => candidate.id !== draft.id),
    ],
  };
};

const applyParticipantMutation = (
  snapshot: CognitiveOsSnapshot,
  result: ChannelParticipantMutationResult,
  mode: 'upsert' | 'remove',
): CognitiveOsSnapshot => ({
  ...snapshot,
  channels: snapshot.channels.map((channel) => (channel.id === result.channel.id ? result.channel : channel)),
  channelMembers:
    mode === 'remove'
      ? snapshot.channelMembers.filter((member) => member.id !== result.member.id)
      : [result.member, ...snapshot.channelMembers.filter((member) => member.id !== result.member.id)],
  channelMessages: [result.message, ...snapshot.channelMessages.filter((message) => message.id !== result.message.id)],
});

const executeApprovedGovernanceRequest = (
  snapshot: CognitiveOsSnapshot,
  item: WorkflowOutboxItem,
  actor: ChannelMember,
  now: string,
) => {
  const channelId = payloadText(item.payload, 'channelId');
  const operation = payloadText(item.payload, 'operation');
  const requestPayload = payloadRecord(item.payload, 'requestPayload');
  const channel = snapshot.channels.find((candidate) => candidate.id === channelId);

  if (!channel) {
    throw new Error('Approval channel was not found.');
  }

  if (operation === 'channel_member_invite') {
    return {
      mode: 'upsert' as const,
      result: inviteHumanMemberToChannel({
        actorId: actor.id,
        actorName: actor.name,
        channel,
        existingMembers: snapshot.channelMembers,
        memberName: payloadText(requestPayload, 'memberName'),
        now,
        role: payloadText(requestPayload, 'role'),
      }),
    };
  }

  if (operation === 'channel_member_manage') {
    const memberId = payloadText(requestPayload, 'memberId') ?? payloadText(item.payload, 'targetId');
    const member = snapshot.channelMembers.find(
      (candidate) => candidate.id === memberId && candidate.channelId === channel.id,
    );

    if (!member) {
      throw new Error('Approval target member was not found.');
    }

    if (requestPayload.method === 'DELETE') {
      return {
        mode: 'remove' as const,
        result: removeChannelMemberFromChannel({
          actorId: actor.id,
          actorName: actor.name,
          channel,
          member,
          now,
        }),
      };
    }

    return {
      mode: 'upsert' as const,
      result: updateChannelMemberRole({
        actorId: actor.id,
        actorName: actor.name,
        channel,
        member,
        now,
        role: payloadText(requestPayload, 'role') ?? member.role,
      }),
    };
  }

  if (operation === 'channel_ai_role_manage') {
    const memberId = payloadText(requestPayload, 'memberId') ?? payloadText(item.payload, 'targetId');
    const member = snapshot.channelMembers.find(
      (candidate) => candidate.id === memberId && candidate.channelId === channel.id,
    );

    if (!member) {
      throw new Error('Approval target AI member was not found.');
    }

    if (requestPayload.method === 'DELETE') {
      return {
        mode: 'remove' as const,
        result: removeChannelMemberFromChannel({
          actorId: actor.id,
          actorName: actor.name,
          channel,
          member,
          now,
        }),
      };
    }

    return {
      mode: 'upsert' as const,
      result: updateChannelAiRole({
        actorId: actor.id,
        actorName: actor.name,
        aiMode: payloadText(requestPayload, 'aiMode') as Parameters<typeof updateChannelAiRole>[0]['aiMode'],
        channel,
        member,
        now,
        role: payloadText(requestPayload, 'role') ?? member.role,
      }),
    };
  }

  throw new Error(`Unsupported governance operation ${operation ?? 'unknown'}.`);
};

export function applyGovernanceApprovalDecision({
  actorId,
  actorOverride,
  decision,
  now,
  outboxItemId,
  rejectionReason,
  snapshot,
}: ApplyGovernanceApprovalDecisionInput): ApplyGovernanceApprovalDecisionResult {
  const item = snapshot.workflowOutboxItems.find((candidate) => candidate.id === outboxItemId);
  const normalizedRejectionReason = rejectionReason?.trim();

  if (!item || item.kind !== 'human_approval' || !supportedApprovalSourceTypes.has(item.sourceType)) {
    throw new Error('Governance approval request was not found.');
  }

  if (decision === 'reject' && !normalizedRejectionReason) {
    throw new Error('Rejection reason is required.');
  }

  if (item.status === 'succeeded') {
    throw new Error('Governance approval request is already closed.');
  }

  const channelId =
    payloadText(item.payload, 'channelId') ??
    (item.sourceType === 'ActionItem' ? snapshot.uiState.selectedChannelId : undefined);
  const workspaceUser = buildWorkspaceUsersFromChannelMembers(snapshot.channelMembers).find((user) => user.id === actorId);
  const actor =
    actorOverride ??
    snapshot.channelMembers.find((member) => member.id === actorId && member.channelId === channelId) ??
    snapshot.channelMembers.find((member) => member.id === actorId);
  const requiredRole = payloadText(item.payload, 'requiredRole');
  const canDecide =
    requiredRole === 'super_admin' ? workspaceUser?.globalRole === 'workspace_admin' : actor?.isAdmin === true;

  if (!actor || !canDecide) {
    throw new Error(
      requiredRole === 'super_admin'
        ? 'Only super admins can decide workspace workflow approval requests.'
        : 'Only channel admins can decide governance approval requests.',
    );
  }

  const reviewedItem = appendReviewPayload(item, {
    actor,
    decision,
    now,
    rejectionReason: normalizedRejectionReason,
  });
  const closedItem = transitionWorkflowOutboxItem(reviewedItem, 'succeed', now);
  const approvalAuditEvent = buildApprovalAuditEvent({
    actor,
    decision,
    item,
    now,
    rejectionReason: normalizedRejectionReason,
  });

  if (item.sourceType === 'ActionItem') {
    const actionReview = applyActionItemReview(snapshot, item, actor, decision, now, normalizedRejectionReason);
    const workflowOutboxItems = replaceOutboxItem(
      applyActionApprovalToRelatedAgentRuns(
        snapshot.workflowOutboxItems,
        item,
        decision,
        now,
        normalizedRejectionReason,
      ),
      closedItem,
    );

    return {
      auditEvents: [approvalAuditEvent, actionReview.auditEvent],
      outboxItem: closedItem,
      snapshot: {
        ...actionReview.snapshot,
        workflowOutboxItems,
        auditEvents: pushAuditEvents(snapshot.auditEvents, [approvalAuditEvent, actionReview.auditEvent]),
      },
    };
  }

  if (item.sourceType === 'KnowledgeInteractionRecord') {
    const snapshotWithKnowledgeReview = applyKnowledgeInteractionReview(snapshot, item, decision, now);

    return {
      auditEvents: [approvalAuditEvent],
      outboxItem: closedItem,
      snapshot: {
        ...snapshotWithKnowledgeReview,
        workflowOutboxItems: replaceOutboxItem(snapshot.workflowOutboxItems, closedItem),
        auditEvents: pushAuditEvents(snapshot.auditEvents, [approvalAuditEvent]),
      },
    };
  }

  if (item.sourceType === 'ChannelWorkflowDraft') {
    const snapshotWithWorkflowReview = applyChannelWorkflowPublishReview(snapshot, item, actor, decision, now);

    return {
      auditEvents: [approvalAuditEvent],
      outboxItem: closedItem,
      snapshot: {
        ...snapshotWithWorkflowReview,
        workflowOutboxItems: replaceOutboxItem(snapshot.workflowOutboxItems, closedItem),
        auditEvents: pushAuditEvents(snapshot.auditEvents, [approvalAuditEvent]),
      },
    };
  }

  if (decision === 'reject') {
    return {
      auditEvents: [approvalAuditEvent],
      outboxItem: closedItem,
      snapshot: {
        ...snapshot,
        workflowOutboxItems: replaceOutboxItem(snapshot.workflowOutboxItems, closedItem),
        auditEvents: pushAuditEvents(snapshot.auditEvents, [approvalAuditEvent]),
      },
    };
  }

  const mutation = executeApprovedGovernanceRequest(snapshot, item, actor, now);
  const snapshotWithMutation = applyParticipantMutation(snapshot, mutation.result, mutation.mode);

  return {
    auditEvents: [approvalAuditEvent, mutation.result.auditEvent],
    message: mutation.result.message,
    outboxItem: closedItem,
    snapshot: {
      ...snapshotWithMutation,
      workflowOutboxItems: replaceOutboxItem(snapshot.workflowOutboxItems, closedItem),
      auditEvents: pushAuditEvents(snapshot.auditEvents, [approvalAuditEvent, mutation.result.auditEvent]),
    },
  };
}
