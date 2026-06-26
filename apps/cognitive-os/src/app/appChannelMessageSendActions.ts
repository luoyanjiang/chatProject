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
  channelRows: Channel[];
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

const PROJECT_MANAGEMENT_CHANNEL_ID = 'channel-project-management';
const PROJECT_PRIORITY_ANNOUNCEMENT_TITLE = '项目优先级发布';
const PROJECT_PRIORITY_BROADCAST_TITLE = '项目优先级接收';

function stripChannelMessageMarkupToText(content: string) {
  return content
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function getPriorityAnnouncementLines(content: string) {
  return stripChannelMessageMarkupToText(content)
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function getSectionLines(lines: string[], sectionTitle: string, nextSectionTitle: string, maxLines: number) {
  const sectionIndex = lines.findIndex((line) => line === sectionTitle);
  if (sectionIndex < 0) {
    return [];
  }

  const nextSectionIndex = lines.findIndex((line, index) => index > sectionIndex && line === nextSectionTitle);
  const sectionLines = lines.slice(sectionIndex + 1, nextSectionIndex > sectionIndex ? nextSectionIndex : undefined);
  return sectionLines.slice(0, maxLines);
}

function buildProjectPriorityBroadcastContent(targetChannel: Channel, announcementContent: string) {
  const lines = getPriorityAnnouncementLines(announcementContent);
  const modelLine = lines.find((line) => line.startsWith('评估模型：'));
  const targetProjectLine = lines.find((line) => line.includes(`${targetChannel.name} ·`));
  const sGradeLines = getSectionLines(lines, 'S级项目', '本轮优先保障', 3);

  return [
    `${PROJECT_PRIORITY_BROADCAST_TITLE}：${targetChannel.name}`,
    '',
    '来自项目管理频道的最新排序已发布，请本频道 Owner 结合 BRD、需求 List 和里程碑更新执行承诺。',
    modelLine,
    targetProjectLine ? `本频道项目：${targetProjectLine}` : '本频道项目：请 Owner 检查本轮排序是否影响资源承诺。',
    '',
    'S级项目',
    ...(sGradeLines.length > 0 ? sGradeLines : ['详见项目管理频道完整排序。']),
    '',
    '下一步：如本频道项目进入 S级或资源优先保障范围，请在讨论区确认本周资源、风险和需求拆解负责人。',
  ]
    .filter((line): line is string => typeof line === 'string')
    .join('\n');
}

function createProjectPriorityBroadcastMessages({
  announcementContent,
  announcementMessage,
  channelMemberRows,
  channelRows,
  currentMessageRows,
  humanActor,
  now,
  selectedChannel,
  sourceRefs,
}: {
  announcementContent: string;
  announcementMessage?: ChannelMessage;
  channelMemberRows: ChannelMember[];
  channelRows: Channel[];
  currentMessageRows: ChannelMessage[];
  humanActor: ChannelMember;
  now: string;
  selectedChannel: Channel;
  sourceRefs?: string[];
}) {
  if (
    selectedChannel.id !== PROJECT_MANAGEMENT_CHANNEL_ID ||
    !announcementContent.includes(PROJECT_PRIORITY_ANNOUNCEMENT_TITLE)
  ) {
    return [];
  }

  const targetChannels = channelRows.filter(
    (channel) =>
      channel.id !== selectedChannel.id &&
      channel.type === '项目型' &&
      channel.templateKind === 'project_handoff' &&
      channel.status !== 'Archived',
  );

  const generatedMessages: ChannelMessage[] = [];
  for (const targetChannel of targetChannels) {
    const result = composeChannelMessage({
      channel: targetChannel,
      channelMembers: channelMemberRows,
      content: buildProjectPriorityBroadcastContent(targetChannel, announcementContent),
      currentMessageCount:
        currentMessageRows.filter((message) => message.channelId === targetChannel.id).length +
        generatedMessages.filter((message) => message.channelId === targetChannel.id).length,
      humanActor,
      now,
      sourceRefs: Array.from(
        new Set([
          ...(sourceRefs ?? []),
          `channel:${selectedChannel.id}`,
          ...(announcementMessage ? [`message:${announcementMessage.id}`] : []),
          `project-priority-broadcast:${targetChannel.id}`,
        ]),
      ),
    });
    generatedMessages.push(...result.messages);
  }

  return generatedMessages;
}

export function createChannelMessageSendActions({
  addAuditEvent,
  aiActor,
  applySnapshotToState,
  channelMemberRows,
  channelMessageRows,
  channelRows,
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

    setChannelMessageRows((current) => {
      const nextMessages = [...current, ...composition.result.messages];
      return [
        ...nextMessages,
        ...createProjectPriorityBroadcastMessages({
          announcementContent: trimmedContent,
          announcementMessage: composition.result.messages.find((message) => message.authorKind === 'human'),
          channelMemberRows,
          channelRows,
          currentMessageRows: nextMessages,
          humanActor,
          now: composition.now,
          selectedChannel,
          sourceRefs,
        }),
      ];
    });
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
