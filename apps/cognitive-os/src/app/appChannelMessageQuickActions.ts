import type { CognitiveOsBackendCommandApi } from '../domain/backendApi';
import { buildChannelDiscussion } from '../domain/channelDiscussions';
import {
  deleteChannelMessage,
  editChannelMessage,
  resolveChannelMessageReactionLabel,
  toggleChannelMessageReaction,
  toggleChannelMessageUserFlag,
  voteChannelMessagePoll,
} from '../domain/channelMessages';
import { buildChannelPinnedItem, upsertChannelPinnedItem } from '../domain/channelPins';
import { buildChannelThread, markChannelThreadRead, toggleChannelThreadFollow } from '../domain/channelThreads';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import {
  createManualSignalFromChannelMessage,
  createManualSignalFromChannelThread,
} from '../domain/opportunitySignals';
import type {
  AuditEvent,
  Channel,
  ChannelDiscussion,
  ChannelMember,
  ChannelMessage,
  ChannelPinnedItem,
  ChannelThread,
  Signal,
  Topic,
} from '../domain/types';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateChannelMessageQuickActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applySnapshotToState: (snapshot: CognitiveOsSnapshot) => void;
  channelActor?: ChannelMember;
  channelRows: Channel[];
  channelWorkspaceAdmins: ChannelMember[];
  commandApi?: CognitiveOsBackendCommandApi;
  isBackendMode: boolean;
  selectedChannel: Channel;
  setChannelDiscussions: StateSetter<ChannelDiscussion[]>;
  setChannelMessageRows: StateSetter<ChannelMessage[]>;
  setChannelPinnedItems: StateSetter<ChannelPinnedItem[]>;
  setChannelThreads: StateSetter<ChannelThread[]>;
  setSignalRows: StateSetter<Signal[]>;
  signalLinkedChannelMessageIds: Set<string>;
  topicRows: Topic[];
}

export function createChannelMessageQuickActions({
  addAuditEvent,
  applySnapshotToState,
  channelActor,
  channelRows,
  channelWorkspaceAdmins,
  commandApi,
  isBackendMode,
  selectedChannel,
  setChannelDiscussions,
  setChannelMessageRows,
  setChannelPinnedItems,
  setChannelThreads,
  setSignalRows,
  signalLinkedChannelMessageIds,
  topicRows,
}: CreateChannelMessageQuickActionsOptions) {
  const markChannelMessageAsSignal = (message: ChannelMessage, now = new Date().toISOString()) => {
    if (signalLinkedChannelMessageIds.has(message.id)) {
      return;
    }

    const actorName = channelWorkspaceAdmins[0]?.name ?? '频道管理员';
    const signal = createManualSignalFromChannelMessage({
      actor: actorName,
      channels: channelRows,
      message,
      now,
      topics: topicRows,
    });

    setSignalRows((current) =>
      current.some((item) => item.id === signal.id || (item.sourceRef.id === message.id && item.tags.includes('manual')))
        ? current
        : [signal, ...current],
    );
    addAuditEvent(
      {
        id: `audit-signal-manual-marked-${signal.id}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
        action: 'signal.manual_marked',
        actor: actorName,
        targetId: signal.id,
        targetType: 'Signal',
        summary: `${actorName} 将频道消息标记为机会信号：${signal.title}`,
        createdAt: now,
      },
      { openPanel: false },
    );
  };

  const handleMarkChannelMessageAsSignal = (message: ChannelMessage) => {
    markChannelMessageAsSignal(message);
  };

  const markChannelThreadAsSignal = (
    thread: ChannelThread,
    rootMessage: ChannelMessage,
    replies: ChannelMessage[],
    now = new Date().toISOString(),
  ) => {
    const actorName = channelWorkspaceAdmins[0]?.name ?? '频道管理员';
    const signal = createManualSignalFromChannelThread({
      actor: actorName,
      channels: channelRows,
      replies,
      rootMessage,
      thread,
      now,
      topics: topicRows,
    });

    setSignalRows((current) =>
      current.some(
        (item) =>
          item.id === signal.id ||
          (item.sourceRef.type === 'channel_thread' && item.sourceRef.id === thread.id && item.tags.includes('manual')),
      )
        ? current
        : [signal, ...current],
    );
    addAuditEvent(
      {
        id: `audit-signal-manual-thread-marked-${signal.id}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
        action: 'signal.manual_marked',
        actor: actorName,
        targetId: signal.id,
        targetType: 'Signal',
        summary: `${actorName} 将频道线程标记为机会信号：${signal.title}`,
        createdAt: now,
      },
      { openPanel: false },
    );
  };

  const handleMarkChannelThreadAsSignal = (
    thread: ChannelThread,
    rootMessage: ChannelMessage,
    replies: ChannelMessage[],
  ) => {
    markChannelThreadAsSignal(thread, rootMessage, replies);
  };

  const handleCreateChannelThread = (message: ChannelMessage) => {
    if (!channelActor) {
      return;
    }

    if (commandApi && isBackendMode) {
      void commandApi
        .createChannelThread(selectedChannel.id, {
          actorId: channelActor.id,
          rootMessageId: message.id,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
        })
        .catch(() => undefined);
      return;
    }

    const thread = buildChannelThread({
      actorId: channelActor.id,
      now: new Date().toISOString(),
      rootMessage: message,
    });
    setChannelThreads((current) =>
      current.some((item) => item.id === thread.id) ? current : [...current, thread],
    );
  };

  const handleMarkChannelThreadRead = (threadId: string) => {
    if (!channelActor) {
      return;
    }

    setChannelThreads((current) => {
      let didChange = false;
      const nextThreads = current.map((thread) => {
        if (thread.id !== threadId || !thread.unreadByUserIds.includes(channelActor.id)) {
          return thread;
        }

        didChange = true;

        return markChannelThreadRead(thread, channelActor.id, new Date().toISOString());
      });

      return didChange ? nextThreads : current;
    });

    if (commandApi && isBackendMode) {
      void commandApi
        .markChannelThreadRead(selectedChannel.id, threadId, {
          actorId: channelActor.id,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
        })
        .catch(() => undefined);
    }
  };

  const handleToggleChannelThreadFollow = (threadId: string) => {
    if (!channelActor) {
      return;
    }

    const now = new Date().toISOString();

    setChannelThreads((current) =>
      current.map((thread) => {
        if (thread.id !== threadId) {
          return thread;
        }

        return toggleChannelThreadFollow(thread, channelActor.id, now).thread;
      }),
    );

    if (commandApi && isBackendMode) {
      void commandApi
        .toggleChannelThreadFollow(selectedChannel.id, threadId, {
          actorId: channelActor.id,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
        })
        .catch(() => undefined);
    }
  };

  const handleCreateChannelDiscussion = (message: ChannelMessage) => {
    if (!channelActor) {
      return;
    }

    const title = message.content.slice(0, 48);
    const sourceRefs = [`message:${message.id}`];

    if (commandApi && isBackendMode) {
      void commandApi
        .createChannelDiscussion(selectedChannel.id, {
          actorId: channelActor.id,
          participantIds: [message.authorId],
          sourceRefs,
          title,
          topic: title,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
        })
        .catch(() => undefined);
      return;
    }

    const discussion = buildChannelDiscussion({
      actorId: channelActor.id,
      channelId: message.channelId,
      now: new Date().toISOString(),
      participantIds: [message.authorId],
      sourceRefs,
      title,
      topic: title,
    });
    setChannelDiscussions((current) =>
      current.some((item) => item.id === discussion.id) ? current : [...current, discussion],
    );
  };

  const handlePinChannelMessage = (message: ChannelMessage) => {
    if (!channelActor) {
      return;
    }

    const label = message.content;
    const sourceRef = `message:${message.id}`;

    if (commandApi && isBackendMode) {
      void commandApi
        .pinChannelItem(selectedChannel.id, {
          actorId: channelActor.id,
          kind: 'message',
          label,
          sourceRef,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
        })
        .catch(() => undefined);
      return;
    }

    const pinnedItem = buildChannelPinnedItem({
      channelId: message.channelId,
      kind: 'message',
      label,
      pinnedAt: new Date().toISOString(),
      pinnedBy: channelActor.id,
      sourceRef,
    });
    setChannelPinnedItems((current) => upsertChannelPinnedItem(current, pinnedItem));
  };

  const handleToggleChannelMessageUserFlag = (
    message: ChannelMessage,
    field: 'laterByUserIds' | 'savedByUserIds',
  ) => {
    if (!channelActor) {
      return;
    }

    const actorId = channelActor.id;
    const flag = field === 'savedByUserIds' ? 'saved' : 'later';

    setChannelMessageRows((current) =>
      current.map((candidate) =>
        candidate.id === message.id
          ? toggleChannelMessageUserFlag({
              actorId,
              flag,
              message: candidate,
            }).message
          : candidate,
      ),
    );

    if (commandApi && isBackendMode) {
      void commandApi
        .toggleChannelMessageUserFlag(selectedChannel.id, message.id, {
          actorId,
          flag,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
        })
        .catch(() => undefined);
    }
  };

  const handleToggleChannelMessageReaction = (message: ChannelMessage, reactionKey: string) => {
    if (!channelActor) {
      return;
    }

    const actorId = channelActor.id;
    const reactionLabel = resolveChannelMessageReactionLabel(reactionKey);

    setChannelMessageRows((current) =>
      current.map((candidate) =>
        candidate.id === message.id
          ? toggleChannelMessageReaction({
              actorId,
              label: reactionLabel,
              message: candidate,
              reactionKey,
            }).message
          : candidate,
      ),
    );

    if (commandApi && isBackendMode) {
      void commandApi
        .toggleChannelMessageReaction(selectedChannel.id, message.id, {
          actorId,
          label: reactionLabel,
          reactionKey,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
        })
        .catch(() => undefined);
    }
  };

  const handleVoteChannelMessagePoll = (message: ChannelMessage, optionId: string) => {
    if (!channelActor) {
      return;
    }

    setChannelMessageRows((current) =>
      current.map((candidate) =>
        candidate.id === message.id
          ? voteChannelMessagePoll({
              actorId: channelActor.id,
              message: candidate,
              optionId,
            }).message
          : candidate,
      ),
    );
  };

  const handleTriggerAgentHubMessageShortcut = async (message: ChannelMessage, prompt?: string) => {
    if (!channelActor || !commandApi || !isBackendMode) {
      return undefined;
    }

    const response = await commandApi.triggerAgentHubMessageShortcut(selectedChannel.id, message.id, {
      actorId: channelActor.id,
      ...(prompt?.trim() ? { prompt: prompt.trim() } : {}),
    });
    applySnapshotToState(response.snapshot);

    return response;
  };

  const handleEditChannelMessage = (message: ChannelMessage, content: string) => {
    if (!channelActor) {
      return;
    }

    const trimmedContent = content.trim();

    if (!trimmedContent || trimmedContent === message.content) {
      return;
    }

    const now = new Date().toISOString();
    setChannelMessageRows((current) =>
      current.map((candidate) =>
        candidate.id === message.id
          ? editChannelMessage({
              actorId: channelActor.id,
              content: trimmedContent,
              message: candidate,
              now,
            })
          : candidate,
      ),
    );

    if (commandApi && isBackendMode) {
      void commandApi
        .editChannelMessage(selectedChannel.id, message.id, {
          actorId: channelActor.id,
          content: trimmedContent,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
        })
        .catch(() => undefined);
      return;
    }

    addAuditEvent(
      {
        id: `audit-channel-message-edited-${message.id}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
        action: 'channel.message_edited',
        actor: channelActor.name,
        targetId: message.id,
        targetType: 'ChannelMessage',
        summary: `${channelActor.name} 编辑了频道消息：${trimmedContent.slice(0, 48)}`,
        createdAt: now,
      },
      { openPanel: false },
    );
  };

  const handleDeleteChannelMessage = (message: ChannelMessage) => {
    if (!channelActor || message.authorId !== channelActor.id) {
      return;
    }

    const now = new Date().toISOString();
    const deletedMessage = deleteChannelMessage({
      actorId: channelActor.id,
      message,
    });
    setChannelMessageRows((current) => current.filter((candidate) => candidate.id !== message.id));

    if (commandApi && isBackendMode) {
      void commandApi
        .deleteChannelMessage(selectedChannel.id, deletedMessage.id, {
          actorId: channelActor.id,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
        })
        .catch(() => undefined);
      return;
    }

    addAuditEvent(
      {
        id: `audit-channel-message-deleted-${deletedMessage.id}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
        action: 'channel.message_deleted',
        actor: channelActor.name,
        targetId: deletedMessage.id,
        targetType: 'ChannelMessage',
        summary: `${channelActor.name} 删除了频道消息：${deletedMessage.content.slice(0, 48)}`,
        createdAt: now,
      },
      { openPanel: false },
    );
  };

  return {
    handleCreateChannelDiscussion,
    handleCreateChannelThread,
    handleDeleteChannelMessage,
    handleEditChannelMessage,
    handleMarkChannelMessageAsSignal,
    handleMarkChannelThreadAsSignal,
    handleMarkChannelThreadRead,
    handleToggleChannelThreadFollow,
    handlePinChannelMessage,
    handleToggleChannelMessageReaction,
    handleVoteChannelMessagePoll,
    handleToggleChannelMessageUserFlag,
    handleTriggerAgentHubMessageShortcut,
    markChannelMessageAsSignal,
    markChannelThreadAsSignal,
  };
}
