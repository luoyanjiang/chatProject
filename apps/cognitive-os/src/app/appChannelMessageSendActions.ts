import type {
  CognitiveOsBackendCommandApi,
  CognitiveOsBackendResourceApi,
} from '../domain/backendApi';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import { composeChannelMessage } from '../domain/selectors';
import type {
  AuditEvent,
  Channel,
  ChannelMember,
  ChannelMessage,
  ChannelMessageAttachmentInput,
  ChannelMessagePoll,
  ChannelSmartLinkKey,
  ChannelThread,
} from '../domain/types';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface LocalChannelCommandMessage {
  humanMessage: ChannelMessage;
  now: string;
  openSmartLink?: ChannelSmartLinkKey;
}

interface CreateChannelMessageSendActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  aiActor?: ChannelMember;
  applySnapshotToState: (snapshot: CognitiveOsSnapshot) => void;
  channelMemberRows: ChannelMember[];
  channelMessageRows: ChannelMessage[];
  commandApi?: CognitiveOsBackendCommandApi;
  humanActor?: ChannelMember;
  isBackendMode: boolean;
  resourceApi?: CognitiveOsBackendResourceApi;
  selectedChannel: Channel;
  setChannelMessageRows: StateSetter<ChannelMessage[]>;
  setChannelThreads: StateSetter<ChannelThread[]>;
  setIsAiEventPanelDismissed: (value: boolean) => void;
  setIsAiEventPanelOpen: (value: boolean) => void;
}

export function createChannelMessageSendActions({
  addAuditEvent,
  aiActor,
  applySnapshotToState,
  channelMemberRows,
  channelMessageRows,
  commandApi,
  humanActor,
  isBackendMode,
  resourceApi,
  selectedChannel,
  setChannelMessageRows,
  setChannelThreads,
  setIsAiEventPanelDismissed,
  setIsAiEventPanelOpen,
}: CreateChannelMessageSendActionsOptions) {
  const createLocalMessageComposition = (
    content: string,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
    attachments?: ChannelMessageAttachmentInput[],
    sourceRefs?: string[],
    poll?: ChannelMessagePoll,
  ) => {
    const trimmedContent = content.trim();
    if (!trimmedContent || !humanActor) {
      return undefined;
    }

    const replyToMessage = replyToMessageId
      ? channelMessageRows.find(
          (message) => message.id === replyToMessageId && message.channelId === selectedChannel.id,
        )
      : undefined;
    const now = new Date().toISOString();
    const result = composeChannelMessage({
      channel: selectedChannel,
      channelMembers: channelMemberRows,
      content: trimmedContent,
      currentMessageCount: channelMessageRows.filter((message) => message.channelId === selectedChannel.id).length,
      humanActor,
      attachments,
      aiActor,
      now,
      replyToMessage,
      sharedPost,
      sourceRefs,
      poll,
    });

    return {
      now,
      replyToMessage,
      result,
    };
  };

  const updateReplyThreadForLocalMessage = (
    replyToMessage: ChannelMessage | undefined,
    messages: ChannelMessage[],
    now: string,
  ) => {
    if (!replyToMessage || !humanActor) {
      return;
    }

    const humanReplyCount = messages.filter(
      (message) => message.authorKind === 'human' && message.replyToMessageId === replyToMessage.id,
    ).length;
    if (humanReplyCount <= 0) {
      return;
    }

    setChannelThreads((current) =>
      current.map((thread) => {
        if (thread.rootMessageId !== replyToMessage.id) {
          return thread;
        }

        const unreadTargets = [...thread.followerIds, replyToMessage.authorId].filter(
          (memberId) => memberId !== humanActor.id,
        );

        return {
          ...thread,
          participantIds: Array.from(new Set([...thread.participantIds, humanActor.id])),
          followerIds: Array.from(new Set([...thread.followerIds, humanActor.id])),
          replyCount: thread.replyCount + humanReplyCount,
          unreadByUserIds: Array.from(new Set([...thread.unreadByUserIds, ...unreadTargets])),
          updatedAt: now,
        };
      }),
    );
  };

  const handleChannelMessageSend = (
    content: string,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
    attachments?: ChannelMessageAttachmentInput[],
    sourceRefs?: string[],
    poll?: ChannelMessagePoll,
  ) => {
    const trimmedContent = content.trim();
    if (!trimmedContent || !humanActor) {
      return undefined;
    }

    const replyToMessage = replyToMessageId
      ? channelMessageRows.find(
          (message) => message.id === replyToMessageId && message.channelId === selectedChannel.id,
        )
      : undefined;

    if (resourceApi && isBackendMode) {
      const shouldTriggerAiIntervention = /@ai|@AI/.test(trimmedContent) && Boolean(aiActor && commandApi);

      void resourceApi
        .createChannelMessage(selectedChannel.id, {
          actorId: humanActor.id,
          content: trimmedContent,
          attachments,
          replyToMessageId: replyToMessage?.id,
          sharedPost,
          sourceRefs,
        })
        .then((response) => {
          setChannelMessageRows((current) =>
            current.some((message) => message.id === response.message.id)
              ? current
              : [...current, response.message],
          );
          addAuditEvent(response.auditEvent);

          if (shouldTriggerAiIntervention && aiActor && commandApi) {
            return commandApi
              .runAgentRuntimeTask({
                actor: aiActor.name,
                channelId: selectedChannel.id,
                kind: 'discussion_intervention',
              })
              .then((agentResponse) => {
                applySnapshotToState(agentResponse.snapshot);
                setIsAiEventPanelOpen(true);
                setIsAiEventPanelDismissed(false);
              });
          }

          return undefined;
        })
        .catch(() => undefined);

      return shouldTriggerAiIntervention ? 'summary' : undefined;
    }

    const composition = createLocalMessageComposition(content, replyToMessageId, sharedPost, attachments, sourceRefs, poll);
    if (!composition) {
      return undefined;
    }

    setChannelMessageRows((current) => [...current, ...composition.result.messages]);
    updateReplyThreadForLocalMessage(composition.replyToMessage, composition.result.messages, composition.now);
    if (composition.result.auditEvent) {
      addAuditEvent(composition.result.auditEvent);
    }

    return composition.result.openSmartLink;
  };

  const createLocalChannelCommandMessage = (
    content: string,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
  ): LocalChannelCommandMessage | undefined => {
    const composition = createLocalMessageComposition(content, replyToMessageId, sharedPost);
    if (!composition) {
      return undefined;
    }

    setChannelMessageRows((current) => [...current, ...composition.result.messages]);
    if (composition.result.auditEvent) {
      addAuditEvent(composition.result.auditEvent);
    }

    return {
      humanMessage:
        composition.result.messages.find((message) => message.authorKind === 'human') ??
        composition.result.messages[0],
      now: composition.now,
      openSmartLink: composition.result.openSmartLink,
    };
  };

  return {
    createLocalChannelCommandMessage,
    handleChannelMessageSend,
  };
}
