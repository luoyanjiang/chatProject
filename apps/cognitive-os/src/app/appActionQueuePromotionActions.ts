import type { CognitiveOsBackendWorkflowCommand } from '../domain/backendApi';
import type {
  BackendResourceMutationApi,
} from '../domain/backendResourceMutations';
import { persistActionPromotionResources } from '../domain/backendResourceMutations';
import type {
  ActionItem,
  AuditEvent,
  Channel,
  ChannelWorkspace,
  CognitiveDiff,
  IdeaRecord,
  KnowledgeCandidate,
} from '../domain/types';
import {
  applyApprovedActionIdeaPromotion,
  applyCognitiveDiffActionPromotion,
  applyWorkflowTemplateIntentQueue,
  type WorkflowEffect,
  type WorkflowTemplateId,
} from '../domain/workflowCommands';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateActionQueuePromotionActionsOptions {
  actions: ActionItem[];
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applyWorkflowEffects: (effects: WorkflowEffect[]) => void;
  channelWorkspace: ChannelWorkspace;
  cognitiveDiffRows: CognitiveDiff[];
  enqueueOutboxItems: (items: WorkflowOutboxItem[]) => void;
  ideaRows: IdeaRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
  persistBackendResourceMutation: (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => void;
  runBackendWorkflowCommand: (command: CognitiveOsBackendWorkflowCommand) => boolean;
  selectedChannel: Channel;
  setActions: StateSetter<ActionItem[]>;
  setIdeaRows: StateSetter<IdeaRecord[]>;
  setKnowledgeCandidates: StateSetter<KnowledgeCandidate[]>;
}

export function createActionQueuePromotionActions({
  actions,
  addAuditEvent,
  applyWorkflowEffects,
  channelWorkspace,
  cognitiveDiffRows,
  enqueueOutboxItems,
  ideaRows,
  knowledgeCandidates,
  persistBackendResourceMutation,
  runBackendWorkflowCommand,
  selectedChannel,
  setActions,
  setIdeaRows,
  setKnowledgeCandidates,
}: CreateActionQueuePromotionActionsOptions) {
  const resolveChannelHumanActor = () =>
    channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');

  const handlePromoteDailyDiffAction = (diffId: string) => {
    const diff = cognitiveDiffRows.find((item) => item.id === diffId);
    const actor = resolveChannelHumanActor();

    if (!diff || !actor) {
      return;
    }

    const result = applyCognitiveDiffActionPromotion({
      actions,
      actor: actor.name,
      diff,
    });
    const promotedAction = result.patch.actions.find((action) => action.id === `action-${diff.id}`);

    setActions(result.patch.actions);
    enqueueOutboxItems(result.outboxItems);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent, { openPanel: false });

    if (promotedAction && !result.idempotentReplay) {
      persistBackendResourceMutation(
        (api) =>
          persistActionPromotionResources(api, {
            action: promotedAction,
            auditEvent: result.auditEvent,
            outboxItems: result.outboxItems,
          }),
        {
          operation: '推进 Daily Diff 建议到行动队列',
          resourceId: promotedAction.id,
          resourceTable: 'actions/audit_events',
        },
      );
    }
  };

  const handleQueueWorkflowTemplateIntent = (templateId: WorkflowTemplateId) => {
    const actor = resolveChannelHumanActor();

    if (!actor) {
      return;
    }

    const result = applyWorkflowTemplateIntentQueue({
      actions,
      actor: actor.name,
      channelId: selectedChannel.id,
      now: new Date().toISOString(),
      templateId,
    });
    const queuedAction = result.patch.actions.find(
      (action) => action.id === `action-workflow-template-${selectedChannel.id}-${templateId}`,
    );

    setActions(result.patch.actions);
    enqueueOutboxItems(result.outboxItems);
    addAuditEvent(result.auditEvent, { openPanel: false });

    if (queuedAction && !result.idempotentReplay) {
      persistBackendResourceMutation(
        (api) =>
          persistActionPromotionResources(api, {
            action: queuedAction,
            auditEvent: result.auditEvent,
            outboxItems: result.outboxItems,
          }),
        {
          operation: '排队频道工作流模板意图',
          resourceId: queuedAction.id,
          resourceTable: 'actions/audit_events',
        },
      );
    }
  };

  const handlePromoteApprovedActionToIdea = (actionId: string) => {
    const action = actions.find((item) => item.id === actionId);
    const diffId = actionId.startsWith('action-') ? actionId.replace(/^action-/, '') : undefined;
    const diff = diffId ? cognitiveDiffRows.find((item) => item.id === diffId) : undefined;
    const actor = resolveChannelHumanActor();

    if (!action || !diff || !actor) {
      return;
    }

    if (
      runBackendWorkflowCommand({
        type: 'approved_action_idea_promotion',
        actionId,
        actor: actor.name,
      })
    ) {
      return;
    }

    try {
      const result = applyApprovedActionIdeaPromotion({
        action,
        actions,
        actor: actor.name,
        diff,
        ideaRows,
        knowledgeCandidates,
      });

      setActions(result.patch.actions);
      setIdeaRows(result.patch.ideaRows);
      setKnowledgeCandidates(result.patch.knowledgeCandidates);
      applyWorkflowEffects(result.effects);
      addAuditEvent(result.auditEvent, { openPanel: false });
    } catch {
      return;
    }
  };

  return {
    handlePromoteApprovedActionToIdea,
    handlePromoteDailyDiffAction,
    handleQueueWorkflowTemplateIntent,
  };
}
