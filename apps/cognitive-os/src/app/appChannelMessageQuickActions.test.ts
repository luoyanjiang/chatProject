import { describe, expect, it, vi } from 'vitest';
import type { CognitiveOsBackendCommandApi } from '../domain/backendApi';
import { createInitialCognitiveOsSnapshot } from '../domain/mockApi';
import type {
  AuditEvent,
  ChannelDiscussion,
  ChannelPinnedItem,
  ChannelThread,
  Signal,
} from '../domain/types';
import { createChannelMessageQuickActions } from './appChannelMessageQuickActions';

describe('app channel message quick actions', () => {
  it('optimistically toggles reactions and persists them through the backend in backend mode', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const selectedChannel = snapshot.channels.find((channel) => channel.id === 'channel-sales')!;
    const channelActor = snapshot.channelMembers.find(
      (member) => member.id === 'member-sales-owner' && member.channelId === selectedChannel.id,
    )!;
    const targetMessage = snapshot.channelMessages.find((message) => message.channelId === selectedChannel.id)!;
    let channelMessages = snapshot.channelMessages;
    const backendSnapshot = {
      ...snapshot,
      channelMessages: [
        {
          ...targetMessage,
          reactionSummary: [
            {
              key: '🎉',
              label: '庆祝',
              userIds: [channelActor.id],
            },
          ],
        },
        ...snapshot.channelMessages.filter((message) => message.id !== targetMessage.id),
      ],
    };
    const applySnapshotToState = vi.fn();
    const toggleChannelMessageReaction = vi.fn(async () => ({
      auditEvent: {
        action: 'channel.message_reaction_added',
        actor: channelActor.name,
        createdAt: '2026-05-21T12:12:00.000Z',
        id: 'audit-message-reaction',
        summary: '添加庆祝反应',
        targetId: targetMessage.id,
        targetType: 'ChannelMessage',
      } as AuditEvent,
      message: backendSnapshot.channelMessages[0],
      snapshot: backendSnapshot,
    }));

    const actions = createChannelMessageQuickActions({
      addAuditEvent: vi.fn(),
      applySnapshotToState,
      channelActor,
      channelRows: snapshot.channels,
      channelWorkspaceAdmins: [channelActor],
      commandApi: { toggleChannelMessageReaction } as unknown as CognitiveOsBackendCommandApi,
      isBackendMode: true,
      selectedChannel,
      setChannelDiscussions: vi.fn<(value: ChannelDiscussion[] | ((current: ChannelDiscussion[]) => ChannelDiscussion[])) => void>(),
      setChannelMessageRows: (value) => {
        channelMessages = typeof value === 'function' ? value(channelMessages) : value;
      },
      setChannelPinnedItems: vi.fn<(value: ChannelPinnedItem[] | ((current: ChannelPinnedItem[]) => ChannelPinnedItem[])) => void>(),
      setChannelThreads: vi.fn<(value: ChannelThread[] | ((current: ChannelThread[]) => ChannelThread[])) => void>(),
      setSignalRows: vi.fn<(value: Signal[] | ((current: Signal[]) => Signal[])) => void>(),
      signalLinkedChannelMessageIds: new Set(),
      topicRows: snapshot.topics,
    });

    actions.handleToggleChannelMessageReaction(targetMessage, '🎉');

    expect(channelMessages.find((message) => message.id === targetMessage.id)?.reactionSummary).toContainEqual({
      key: '🎉',
      label: '庆祝',
      userIds: [channelActor.id],
    });
    expect(toggleChannelMessageReaction).toHaveBeenCalledWith(selectedChannel.id, targetMessage.id, {
      actorId: channelActor.id,
      label: '庆祝',
      reactionKey: '🎉',
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(applySnapshotToState).toHaveBeenCalledWith(backendSnapshot);
  });

  it('optimistically toggles user flags and persists them through the backend in backend mode', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const selectedChannel = snapshot.channels.find((channel) => channel.id === 'channel-sales')!;
    const channelActor = snapshot.channelMembers.find(
      (member) => member.id === 'member-sales-owner' && member.channelId === selectedChannel.id,
    )!;
    const targetMessage = snapshot.channelMessages.find((message) => message.channelId === selectedChannel.id)!;
    let channelMessages = snapshot.channelMessages;
    const backendSnapshot = {
      ...snapshot,
      channelMessages: [
        {
          ...targetMessage,
          savedByUserIds: [channelActor.id],
        },
        ...snapshot.channelMessages.filter((message) => message.id !== targetMessage.id),
      ],
    };
    const applySnapshotToState = vi.fn();
    const toggleChannelMessageUserFlag = vi.fn(async () => ({
      auditEvent: {
        action: 'channel.message_saved',
        actor: channelActor.name,
        createdAt: '2026-05-21T12:13:00.000Z',
        id: 'audit-message-saved',
        summary: '收藏消息',
        targetId: targetMessage.id,
        targetType: 'ChannelMessage',
      } as AuditEvent,
      message: backendSnapshot.channelMessages[0],
      snapshot: backendSnapshot,
    }));

    const actions = createChannelMessageQuickActions({
      addAuditEvent: vi.fn(),
      applySnapshotToState,
      channelActor,
      channelRows: snapshot.channels,
      channelWorkspaceAdmins: [channelActor],
      commandApi: { toggleChannelMessageUserFlag } as unknown as CognitiveOsBackendCommandApi,
      isBackendMode: true,
      selectedChannel,
      setChannelDiscussions: vi.fn<(value: ChannelDiscussion[] | ((current: ChannelDiscussion[]) => ChannelDiscussion[])) => void>(),
      setChannelMessageRows: (value) => {
        channelMessages = typeof value === 'function' ? value(channelMessages) : value;
      },
      setChannelPinnedItems: vi.fn<(value: ChannelPinnedItem[] | ((current: ChannelPinnedItem[]) => ChannelPinnedItem[])) => void>(),
      setChannelThreads: vi.fn<(value: ChannelThread[] | ((current: ChannelThread[]) => ChannelThread[])) => void>(),
      setSignalRows: vi.fn<(value: Signal[] | ((current: Signal[]) => Signal[])) => void>(),
      signalLinkedChannelMessageIds: new Set(),
      topicRows: snapshot.topics,
    });

    actions.handleToggleChannelMessageUserFlag(targetMessage, 'savedByUserIds');

    expect(channelMessages.find((message) => message.id === targetMessage.id)?.savedByUserIds).toEqual([
      channelActor.id,
    ]);
    expect(toggleChannelMessageUserFlag).toHaveBeenCalledWith(selectedChannel.id, targetMessage.id, {
      actorId: channelActor.id,
      flag: 'saved',
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(applySnapshotToState).toHaveBeenCalledWith(backendSnapshot);
  });

  it('optimistically edits messages and persists them through the backend in backend mode', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const selectedChannel = snapshot.channels.find((channel) => channel.id === 'channel-sales')!;
    const channelActor = snapshot.channelMembers.find(
      (member) => member.id === 'member-sales-owner' && member.channelId === selectedChannel.id,
    )!;
    const targetMessage = snapshot.channelMessages.find(
      (message) => message.channelId === selectedChannel.id && message.authorId === channelActor.id,
    )!;
    let channelMessages = snapshot.channelMessages;
    const editedContent = '更新后的预算委员会证据消息';
    const backendSnapshot = {
      ...snapshot,
      channelMessages: [
        {
          ...targetMessage,
          content: editedContent,
          editedById: channelActor.id,
        },
        ...snapshot.channelMessages.filter((message) => message.id !== targetMessage.id),
      ],
    };
    const applySnapshotToState = vi.fn();
    const editChannelMessage = vi.fn(async () => ({
      auditEvent: {
        action: 'channel.message_edited',
        actor: channelActor.name,
        createdAt: '2026-05-21T12:14:00.000Z',
        id: 'audit-message-edited',
        summary: '编辑消息',
        targetId: targetMessage.id,
        targetType: 'ChannelMessage',
      } as AuditEvent,
      message: backendSnapshot.channelMessages[0],
      snapshot: backendSnapshot,
    }));

    const actions = createChannelMessageQuickActions({
      addAuditEvent: vi.fn(),
      applySnapshotToState,
      channelActor,
      channelRows: snapshot.channels,
      channelWorkspaceAdmins: [channelActor],
      commandApi: { editChannelMessage } as unknown as CognitiveOsBackendCommandApi,
      isBackendMode: true,
      selectedChannel,
      setChannelDiscussions: vi.fn<(value: ChannelDiscussion[] | ((current: ChannelDiscussion[]) => ChannelDiscussion[])) => void>(),
      setChannelMessageRows: (value) => {
        channelMessages = typeof value === 'function' ? value(channelMessages) : value;
      },
      setChannelPinnedItems: vi.fn<(value: ChannelPinnedItem[] | ((current: ChannelPinnedItem[]) => ChannelPinnedItem[])) => void>(),
      setChannelThreads: vi.fn<(value: ChannelThread[] | ((current: ChannelThread[]) => ChannelThread[])) => void>(),
      setSignalRows: vi.fn<(value: Signal[] | ((current: Signal[]) => Signal[])) => void>(),
      signalLinkedChannelMessageIds: new Set(),
      topicRows: snapshot.topics,
    });

    actions.handleEditChannelMessage(targetMessage, editedContent);

    expect(channelMessages.find((message) => message.id === targetMessage.id)).toMatchObject({
      content: editedContent,
      editedById: channelActor.id,
    });
    expect(editChannelMessage).toHaveBeenCalledWith(selectedChannel.id, targetMessage.id, {
      actorId: channelActor.id,
      content: editedContent,
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(applySnapshotToState).toHaveBeenCalledWith(backendSnapshot);
  });

  it('optimistically deletes messages and persists them through the backend in backend mode', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const selectedChannel = snapshot.channels.find((channel) => channel.id === 'channel-sales')!;
    const channelActor = snapshot.channelMembers.find(
      (member) => member.id === 'member-sales-owner' && member.channelId === selectedChannel.id,
    )!;
    const targetMessage = snapshot.channelMessages.find(
      (message) => message.channelId === selectedChannel.id && message.authorId === channelActor.id,
    )!;
    let channelMessages = snapshot.channelMessages;
    const backendSnapshot = {
      ...snapshot,
      channelMessages: snapshot.channelMessages.filter((message) => message.id !== targetMessage.id),
    };
    const applySnapshotToState = vi.fn();
    const deleteChannelMessage = vi.fn(async () => ({
      auditEvent: {
        action: 'channel.message_deleted',
        actor: channelActor.name,
        createdAt: '2026-05-21T12:15:00.000Z',
        id: 'audit-message-deleted',
        summary: '删除消息',
        targetId: targetMessage.id,
        targetType: 'ChannelMessage',
      } as AuditEvent,
      deletedMessageId: targetMessage.id,
      snapshot: backendSnapshot,
    }));

    const actions = createChannelMessageQuickActions({
      addAuditEvent: vi.fn(),
      applySnapshotToState,
      channelActor,
      channelRows: snapshot.channels,
      channelWorkspaceAdmins: [channelActor],
      commandApi: { deleteChannelMessage } as unknown as CognitiveOsBackendCommandApi,
      isBackendMode: true,
      selectedChannel,
      setChannelDiscussions: vi.fn<(value: ChannelDiscussion[] | ((current: ChannelDiscussion[]) => ChannelDiscussion[])) => void>(),
      setChannelMessageRows: (value) => {
        channelMessages = typeof value === 'function' ? value(channelMessages) : value;
      },
      setChannelPinnedItems: vi.fn<(value: ChannelPinnedItem[] | ((current: ChannelPinnedItem[]) => ChannelPinnedItem[])) => void>(),
      setChannelThreads: vi.fn<(value: ChannelThread[] | ((current: ChannelThread[]) => ChannelThread[])) => void>(),
      setSignalRows: vi.fn<(value: Signal[] | ((current: Signal[]) => Signal[])) => void>(),
      signalLinkedChannelMessageIds: new Set(),
      topicRows: snapshot.topics,
    });

    actions.handleDeleteChannelMessage(targetMessage);

    expect(channelMessages.some((message) => message.id === targetMessage.id)).toBe(false);
    expect(deleteChannelMessage).toHaveBeenCalledWith(selectedChannel.id, targetMessage.id, {
      actorId: channelActor.id,
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(applySnapshotToState).toHaveBeenCalledWith(backendSnapshot);
  });
});
