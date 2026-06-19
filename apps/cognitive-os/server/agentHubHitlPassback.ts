import type { AgentRuntimeRun, AuditEvent } from '../src/domain/types';

export type AgentHubHitlDecision = 'approve' | 'reject';

export interface AgentHubHitlDecisionBody {
  actorId: string;
  comment?: string;
  decision: AgentHubHitlDecision;
  input?: Record<string, unknown>;
}

export interface AgentHubHitlPassbackContext extends AgentHubHitlDecisionBody {
  channelId: string;
  executionId: string;
  submittedAt: string;
  workspaceId: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const optionalString = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined);

export function parseAgentHubHitlDecisionBody(value: unknown): AgentHubHitlDecisionBody {
  if (!isRecord(value)) {
    throw new Error('A valid AgentHub HITL decision body is required.');
  }

  const actorId = optionalString(value.actorId);
  const decision = value.decision;

  if (!actorId || (decision !== 'approve' && decision !== 'reject')) {
    throw new Error('actorId and a valid decision are required.');
  }

  return {
    actorId,
    ...(optionalString(value.comment) ? { comment: optionalString(value.comment) } : {}),
    decision,
    ...(isRecord(value.input) ? { input: value.input } : {}),
  };
}

export const buildAgentHubHitlIdempotencyKey = ({
  actorId,
  decision,
  executionId,
  workspaceId,
}: {
  actorId: string;
  decision: AgentHubHitlDecision;
  executionId: string;
  workspaceId: string;
}) => `agenthub-hitl:${workspaceId}:${executionId}:${actorId}:${decision}`;

export function buildAgentHubHumanInputRequest(context: AgentHubHitlPassbackContext) {
  return {
    actorId: context.actorId,
    channelId: context.channelId,
    decision: context.decision,
    ...(context.comment ? { comment: context.comment } : {}),
    ...(context.input ? { input: context.input } : {}),
    sourceSystem: 'signalhub',
    submittedAt: context.submittedAt,
    workspaceId: context.workspaceId,
  };
}

export function applyAgentHubHitlPassbackToRun(
  run: AgentRuntimeRun,
  context: AgentHubHitlPassbackContext,
): AgentRuntimeRun {
  const approvalStatus = context.decision === 'approve' ? 'approved' : 'rejected';

  return {
    ...run,
    approvalStatus,
    inputRefs: [
      ...new Set([
        ...run.inputRefs,
        `agenthub-hitl-passback:${context.decision}`,
        `agenthub-hitl-actor:${context.actorId}`,
      ]),
    ],
    status: 'blocked',
  };
}

export function buildAgentHubHitlPassbackAuditEvent(context: AgentHubHitlPassbackContext): AuditEvent {
  return {
    action: 'agent.human_input_submitted',
    actor: context.actorId,
    channelId: context.channelId,
    createdAt: context.submittedAt,
    id: `audit-agenthub-hitl-${context.workspaceId}-${context.executionId}-${context.actorId}-${context.decision}`,
    metadata: {
      decision: context.decision,
      sourceRefs: [`agenthub-execution:${context.executionId}`, `channel:${context.channelId}`],
      workspaceId: context.workspaceId,
    },
    sourceRefs: [`agenthub-execution:${context.executionId}`, `channel:${context.channelId}`],
    summary: `${context.actorId} submitted ${context.decision} for AgentHub execution ${context.executionId}.`,
    targetId: context.executionId,
    targetType: 'AgentInvocation',
  };
}
