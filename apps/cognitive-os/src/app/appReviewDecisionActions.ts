import type { CognitiveOsBackendWorkflowCommand } from '../domain/backendApi';
import {
  reviewKnowledgeCandidate,
} from '../domain/selectors';
import type {
  ActionItem,
  AuditEvent,
  Channel,
  KnowledgeCandidate,
} from '../domain/types';
import {
  applyActionDecision,
  type WorkflowEffect,
} from '../domain/workflowCommands';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateReviewDecisionActionsOptions {
  actions: ActionItem[];
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applyWorkflowEffects: (effects: WorkflowEffect[]) => void;
  enqueueOutboxItems: (items: WorkflowOutboxItem[]) => void;
  knowledgeCandidates: KnowledgeCandidate[];
  runBackendWorkflowCommand: (command: CognitiveOsBackendWorkflowCommand) => boolean;
  selectedChannel: Channel;
  setActions: StateSetter<ActionItem[]>;
  setKnowledgeCandidates: StateSetter<KnowledgeCandidate[]>;
}

export function createReviewDecisionActions({
  actions,
  addAuditEvent,
  applyWorkflowEffects,
  enqueueOutboxItems,
  knowledgeCandidates,
  runBackendWorkflowCommand,
  selectedChannel,
  setActions,
  setKnowledgeCandidates,
}: CreateReviewDecisionActionsOptions) {
  const handleActionDecision = (actionId: string, decision: 'approve' | 'reject') => {
    if (
      runBackendWorkflowCommand({
        type: 'action_decision',
        actionId,
        actor: 'channel-admin',
        channelId: selectedChannel.id,
        decision,
      })
    ) {
      return;
    }

    const action = actions.find((item) => item.id === actionId);
    if (!action) {
      return;
    }

    const result = applyActionDecision({
      action,
      actions,
      actor: 'channel-admin',
      channelId: selectedChannel.id,
      decision,
    });

    setActions(result.patch.actions);
    enqueueOutboxItems(result.outboxItems);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  const handleKnowledgeReview = (candidateId: string, decision: 'approve' | 'reject') => {
    const candidate = knowledgeCandidates.find((item) => item.id === candidateId);
    if (!candidate) {
      return;
    }

    const result = reviewKnowledgeCandidate(candidate, decision, 'knowledge-admin');
    setKnowledgeCandidates((current) => current.map((item) => (item.id === candidateId ? result.item : item)));
    addAuditEvent(result.auditEvent);
  };

  return {
    handleActionDecision,
    handleKnowledgeReview,
  };
}
