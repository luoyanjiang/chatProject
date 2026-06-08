import type {
  CognitiveOsBackendCommandApi,
} from '../domain/backendApi';
import type {
  BackendResourceMutationApi,
} from '../domain/backendResourceMutations';
import { persistActionPromotionResources } from '../domain/backendResourceMutations';
import { buildChannelDiscussion } from '../domain/channelDiscussions';
import type { ChannelWorkflowCommandPreview } from '../domain/channelWorkflowCommands';
import {
  buildChannelCommandIdeaCandidate,
  buildChannelCommandResearchTask,
} from '../domain/channelWorkflowCommandExecutions';
import { createChannelCanvasBlockFromDiscussion } from '../domain/channelWorkArtifacts';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import type {
  ActionItem,
  AuditEvent,
  Channel,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelIdeaCandidate,
  ChannelMember,
  ChannelMessage,
  ChannelSmartLinkKey,
  ChannelWorkspace,
  IdeaRecord,
  IdeaResearchDossier,
  KnowledgeCandidate,
} from '../domain/types';
import type { ChannelWorkspaceTabKey } from '../domain/workspaceNavigation';
import {
  applyChannelIdeaCandidateReview,
  applyResearchPlaybookTaskActionQueue,
  type WorkflowEffect,
} from '../domain/workflowCommands';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface LocalChannelCommandMessage {
  humanMessage: ChannelMessage;
  now: string;
  openSmartLink?: ChannelSmartLinkKey;
}

interface CreateChannelWorkflowCommandActionsOptions {
  actions: ActionItem[];
  activeWorkflowIdea: IdeaRecord;
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applySnapshotToState: (snapshot: CognitiveOsSnapshot) => void;
  applyWorkflowEffects: (effects: WorkflowEffect[]) => void;
  canUseBackendCommand: boolean;
  channelActor?: ChannelMember;
  channelCanvasBlocks: ChannelCanvasBlock[];
  channelIdeaCandidateStatuses: Record<string, ChannelIdeaCandidate['reviewStatus']>;
  channelWorkspace: ChannelWorkspace;
  commandApi?: CognitiveOsBackendCommandApi;
  createLocalChannelCommandMessage: (
    content: string,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
  ) => LocalChannelCommandMessage | undefined;
  enqueueOutboxItems: (items: WorkflowOutboxItem[]) => void;
  handleChannelMessageSend: (
    content: string,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
  ) => ChannelSmartLinkKey | undefined;
  handleCreateExperimentListItemFromMessage: (message: ChannelMessage, listId?: string) => void;
  ideaResearchDossier: IdeaResearchDossier;
  ideaRows: IdeaRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
  markChannelMessageAsSignal: (message: ChannelMessage, now?: string) => void;
  openIdeaWorkspace: (ideaId: string, organizationChannelId: string) => void;
  persistBackendResourceMutation: (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => void;
  selectedChannel: Channel;
  setActions: StateSetter<ActionItem[]>;
  setActiveChannelTab: StateSetter<ChannelWorkspaceTabKey>;
  setChannelCanvasBlocks: StateSetter<ChannelCanvasBlock[]>;
  setChannelDiscussions: StateSetter<ChannelDiscussion[]>;
  setChannelIdeaCandidateStatuses: StateSetter<Record<string, ChannelIdeaCandidate['reviewStatus']>>;
  setIdeaRows: StateSetter<IdeaRecord[]>;
  setIsAiEventPanelDismissed: (value: boolean) => void;
  setIsAiEventPanelOpen: (value: boolean) => void;
  setKnowledgeCandidates: StateSetter<KnowledgeCandidate[]>;
  setSelectedIdeaId: (ideaId: string) => void;
}

const workflowCommandIds = new Set(['signal', 'idea', 'research', 'decision', 'experiment']);

export function createChannelWorkflowCommandActions({
  actions,
  activeWorkflowIdea,
  addAuditEvent,
  applySnapshotToState,
  applyWorkflowEffects,
  canUseBackendCommand,
  channelActor,
  channelCanvasBlocks,
  channelIdeaCandidateStatuses,
  channelWorkspace,
  commandApi,
  createLocalChannelCommandMessage,
  enqueueOutboxItems,
  handleChannelMessageSend,
  handleCreateExperimentListItemFromMessage,
  ideaResearchDossier,
  ideaRows,
  knowledgeCandidates,
  markChannelMessageAsSignal,
  openIdeaWorkspace,
  persistBackendResourceMutation,
  selectedChannel,
  setActions,
  setActiveChannelTab,
  setChannelCanvasBlocks,
  setChannelDiscussions,
  setChannelIdeaCandidateStatuses,
  setIdeaRows,
  setIsAiEventPanelDismissed,
  setIsAiEventPanelOpen,
  setKnowledgeCandidates,
  setSelectedIdeaId,
}: CreateChannelWorkflowCommandActionsOptions) {
  const handleExecuteChannelWorkflowCommand = (
    preview: ChannelWorkflowCommandPreview,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
  ) => {
    if (!workflowCommandIds.has(preview.commandId)) {
      return handleChannelMessageSend(preview.payload, replyToMessageId, sharedPost);
    }

    const trimmedContent = preview.payload.trim();
    if (!trimmedContent) {
      return undefined;
    }

    if (canUseBackendCommand) {
      const humanActor =
        channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');
      if (commandApi && humanActor) {
        void commandApi
          .executeChannelWorkflowCommand(selectedChannel.id, {
            actorId: humanActor.id,
            commandId: preview.commandId,
            ...(preview.commandId === 'research' ? { ideaId: activeWorkflowIdea.id } : {}),
            payload: trimmedContent,
            replyToMessageId,
            sharedPost,
          })
          .then((response) => {
            applySnapshotToState(response.snapshot);
            applyWorkflowEffects(response.effects);
            setIsAiEventPanelOpen(false);
            setIsAiEventPanelDismissed(true);
          })
          .catch(() => undefined);
        return undefined;
      }

      return handleChannelMessageSend(trimmedContent, replyToMessageId, sharedPost);
    }

    const commandMessage = createLocalChannelCommandMessage(trimmedContent, replyToMessageId, sharedPost);
    if (!commandMessage?.humanMessage) {
      return undefined;
    }

    if (preview.commandId === 'idea') {
      const actor = channelWorkspace.admins[0]?.name ?? '频道管理员';
      const candidate = buildChannelCommandIdeaCandidate({
        channel: selectedChannel,
        message: commandMessage.humanMessage,
        now: commandMessage.now,
      });
      const result = applyChannelIdeaCandidateReview({
        actor,
        candidate,
        channelIdeaCandidateStatuses,
        decision: 'accept',
        ideaRows,
        knowledgeCandidates,
      });

      setChannelIdeaCandidateStatuses(result.patch.channelIdeaCandidateStatuses);
      setIdeaRows(result.patch.ideaRows);
      setKnowledgeCandidates(result.patch.knowledgeCandidates);
      enqueueOutboxItems(result.outboxItems);
      openIdeaWorkspace(candidate.idea.id, selectedChannel.id);
      setSelectedIdeaId(candidate.idea.id);
      addAuditEvent(result.auditEvent, { openPanel: false });

      return commandMessage.openSmartLink;
    }

    if (preview.commandId === 'research') {
      const task = buildChannelCommandResearchTask({
        dossier: ideaResearchDossier,
        idea: activeWorkflowIdea,
        message: commandMessage.humanMessage,
        now: commandMessage.now,
      });
      const result = applyResearchPlaybookTaskActionQueue({
        actions,
        actor: task.ownerRole,
        idea: activeWorkflowIdea,
        now: commandMessage.now,
        task,
      });
      const action = result.patch.actions.find((item) => item.id === `action-${task.id}`);

      if (action && !result.idempotentReplay) {
        setActions(result.patch.actions);
        enqueueOutboxItems(result.outboxItems);
        addAuditEvent(result.auditEvent, { openPanel: false });
        persistBackendResourceMutation(
          (api) =>
            persistActionPromotionResources(api, {
              action,
              auditEvent: result.auditEvent,
              outboxItems: result.outboxItems,
            }),
          {
            operation: '频道命令发起 Playbook 调研',
            resourceId: action.id,
            resourceTable: 'actions/audit_events',
          },
        );
      }

      openIdeaWorkspace(activeWorkflowIdea.id, activeWorkflowIdea.sourceChannelId);
      setSelectedIdeaId(activeWorkflowIdea.id);

      return commandMessage.openSmartLink;
    }

    if (preview.commandId === 'signal') {
      markChannelMessageAsSignal(commandMessage.humanMessage, commandMessage.now);
      return commandMessage.openSmartLink;
    }

    if (preview.commandId === 'experiment') {
      handleCreateExperimentListItemFromMessage(commandMessage.humanMessage);
      return commandMessage.openSmartLink;
    }

    if (!channelActor) {
      return commandMessage.openSmartLink;
    }

    const sourceRefs = [`message:${commandMessage.humanMessage.id}`];
    const title = commandMessage.humanMessage.content.slice(0, 48);
    const discussion: ChannelDiscussion = {
      ...buildChannelDiscussion({
        actorId: channelActor.id,
        channelId: commandMessage.humanMessage.channelId,
        now: commandMessage.now,
        participantIds: [commandMessage.humanMessage.authorId],
        sourceRefs,
        title,
        topic: title,
      }),
      outcome: 'decision_record',
      status: 'decision_pending',
    };
    setChannelDiscussions((current) =>
      current.some((item) => item.id === discussion.id) ? current : [...current, discussion],
    );

    const canvas =
      channelWorkspace.canvases.find((candidate) => candidate.purpose === 'idea_validation' && candidate.status === 'active') ??
      channelWorkspace.canvases.find((candidate) => candidate.status === 'active') ??
      channelWorkspace.canvases[0];
    if (!canvas) {
      setActiveChannelTab('discussion');
      return commandMessage.openSmartLink;
    }

    const blockResult = createChannelCanvasBlockFromDiscussion({
      actorId: channelActor.id,
      actorName: channelActor.name,
      canvas,
      discussion,
      existingBlocks: channelCanvasBlocks,
      now: commandMessage.now,
    });
    if (blockResult.created) {
      setChannelCanvasBlocks((current) =>
        current.some((block) => block.id === blockResult.block.id) ? current : [...current, blockResult.block],
      );
      if (blockResult.auditEvent) {
        addAuditEvent(blockResult.auditEvent, { openPanel: false });
      }
    }
    setActiveChannelTab('canvas');

    return commandMessage.openSmartLink;
  };

  return {
    handleExecuteChannelWorkflowCommand,
  };
}
