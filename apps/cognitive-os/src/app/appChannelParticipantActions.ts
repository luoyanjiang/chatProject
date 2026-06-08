import { channelInviteErrorMessageByCode } from './channelInvitationMessages';
import type { CognitiveOsBackendCommandApi } from '../domain/backendApi';
import {
  addAiRoleToChannel,
  decideChannelMemberInvitation,
  inviteHumanMemberToChannel,
  removeChannelMemberFromChannel,
  updateChannelAiRole,
  updateChannelMemberRole,
  type ChannelInvitationDecision,
  type ChannelParticipantMutationResult,
} from '../domain/channelParticipants';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import type {
  AuditEvent,
  Channel,
  ChannelMember,
  ChannelMessage,
  ChannelWorkspace,
} from '../domain/types';
import type {
  ChannelAiRoleRequest,
  ChannelInviteRequest,
} from '../components/ChannelHeaderPanel';

interface CreateChannelParticipantActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applySnapshotToState: (snapshot: CognitiveOsSnapshot) => void;
  channelMemberRows: ChannelMember[];
  channelWorkspace: ChannelWorkspace;
  commandApi?: CognitiveOsBackendCommandApi;
  isBackendMode: boolean;
  selectedChannel: Channel;
  setChannelMemberRows: (updater: (current: ChannelMember[]) => ChannelMember[]) => void;
  setChannelMessageRows: (updater: (current: ChannelMessage[]) => ChannelMessage[]) => void;
  setChannelRows: (updater: (current: Channel[]) => Channel[]) => void;
}

export function createChannelParticipantActions({
  addAuditEvent,
  applySnapshotToState,
  channelMemberRows,
  channelWorkspace,
  commandApi,
  isBackendMode,
  selectedChannel,
  setChannelMemberRows,
  setChannelMessageRows,
  setChannelRows,
}: CreateChannelParticipantActionsOptions) {
  const applyChannelParticipantMutation = (result: ChannelParticipantMutationResult) => {
    setChannelRows((current) =>
      current.map((channel) => (channel.id === result.channel.id ? result.channel : channel)),
    );
    setChannelMemberRows((current) =>
      current.some((member) => member.id === result.member.id)
        ? current.map((member) => (member.id === result.member.id ? result.member : member))
        : [...current, result.member],
    );
    setChannelMessageRows((current) =>
      current.some((message) => message.id === result.message.id) ? current : [...current, result.message],
    );
    addAuditEvent(result.auditEvent);
  };

  const applyChannelMemberRemoval = (result: ChannelParticipantMutationResult) => {
    setChannelRows((current) =>
      current.map((channel) => (channel.id === result.channel.id ? result.channel : channel)),
    );
    setChannelMemberRows((current) => current.filter((member) => member.id !== result.member.id));
    setChannelMessageRows((current) =>
      current.some((message) => message.id === result.message.id) ? current : [...current, result.message],
    );
    addAuditEvent(result.auditEvent);
  };

  const resolveChannelAdminActor = () =>
    channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');

  const handleInviteChannelMember = async ({ memberName, role }: ChannelInviteRequest) => {
    const actor = resolveChannelAdminActor();

    if (!actor) {
      return '当前频道没有可执行邀请的频道管理员。';
    }

    if (commandApi && isBackendMode) {
      try {
        const response = await commandApi.inviteChannelMember(selectedChannel.id, {
          actorId: actor.id,
          memberName,
          role,
        });
        applySnapshotToState(response.snapshot);
        return undefined;
      } catch {
        return '后端邀请失败，请确认当前用户具备频道管理员权限。';
      }
    }

    try {
      applyChannelParticipantMutation(
        inviteHumanMemberToChannel({
          actorId: actor.id,
          actorName: actor.name,
          channel: selectedChannel,
          existingMembers: channelMemberRows,
          memberName,
          now: new Date().toISOString(),
          role,
        }),
      );
      return undefined;
    } catch (error) {
      if (error instanceof Error) {
        return channelInviteErrorMessageByCode[error.message] ?? error.message;
      }

      return '邀请失败，请稍后重试。';
    }
  };

  const handleDecideChannelInvitation = async (memberId: string, decision: ChannelInvitationDecision) => {
    const member = channelMemberRows.find((item) => item.id === memberId && item.channelId === selectedChannel.id);
    const admin = resolveChannelAdminActor();
    const actor = decision === 'revoke' ? admin : member;

    if (!member || !actor) {
      return '找不到可处理的成员邀请。';
    }

    if (commandApi && isBackendMode) {
      try {
        const response = await commandApi.decideChannelInvitation(selectedChannel.id, member.id, {
          actorId: actor.id,
          decision,
        });
        applySnapshotToState(response.snapshot);
        return undefined;
      } catch {
        return '邀请处理失败，请确认权限或邀请状态。';
      }
    }

    try {
      applyChannelParticipantMutation(
        decideChannelMemberInvitation({
          actorId: actor.id,
          actorName: actor.name,
          channel: selectedChannel,
          decision,
          member,
          now: new Date().toISOString(),
        }),
      );
      return undefined;
    } catch (error) {
      return error instanceof Error ? error.message : '邀请处理失败。';
    }
  };

  const handleUpdateChannelMemberRole = async (
    memberId: string,
    role: string,
    aiMode?: Channel['aiMode'],
  ) => {
    const member = channelMemberRows.find((item) => item.id === memberId && item.channelId === selectedChannel.id);
    const actor = resolveChannelAdminActor();

    if (!member || !actor) {
      return '找不到可调整的频道成员。';
    }

    if (commandApi && isBackendMode) {
      try {
        const response = await commandApi.updateChannelMemberRole(selectedChannel.id, member.id, {
          actorId: actor.id,
          aiMode,
          role,
        });
        applySnapshotToState(response.snapshot);
        return undefined;
      } catch {
        return '角色调整失败，请确认频道管理员权限。';
      }
    }

    try {
      applyChannelParticipantMutation(
        member.kind === 'ai'
          ? updateChannelAiRole({
              actorId: actor.id,
              actorName: actor.name,
              aiMode,
              channel: selectedChannel,
              member,
              now: new Date().toISOString(),
              role,
            })
          : updateChannelMemberRole({
              actorId: actor.id,
              actorName: actor.name,
              channel: selectedChannel,
              member,
              now: new Date().toISOString(),
              role,
            }),
      );
      return undefined;
    } catch (error) {
      return error instanceof Error ? error.message : '角色调整失败。';
    }
  };

  const handleRemoveChannelMember = async (memberId: string) => {
    const member = channelMemberRows.find((item) => item.id === memberId && item.channelId === selectedChannel.id);
    const actor = resolveChannelAdminActor();

    if (!member || !actor) {
      return '找不到可移出的频道成员。';
    }

    if (commandApi && isBackendMode) {
      try {
        const response = await commandApi.removeChannelMember(selectedChannel.id, member.id, {
          actorId: actor.id,
        });
        applySnapshotToState(response.snapshot);
        return undefined;
      } catch {
        return '移出成员失败，请确认频道管理员权限。';
      }
    }

    try {
      applyChannelMemberRemoval(
        removeChannelMemberFromChannel({
          actorId: actor.id,
          actorName: actor.name,
          channel: selectedChannel,
          member,
          now: new Date().toISOString(),
        }),
      );
      return undefined;
    } catch (error) {
      return error instanceof Error ? error.message : '移出成员失败。';
    }
  };

  const handleAddChannelAiRole = async ({ aiMode, aiName, role }: ChannelAiRoleRequest) => {
    const actor = resolveChannelAdminActor();

    if (!actor) {
      return '当前频道没有可管理 AI 角色的频道管理员。';
    }

    if (commandApi && isBackendMode) {
      try {
        const response = await commandApi.addChannelAiRole(selectedChannel.id, {
          actorId: actor.id,
          aiMode,
          aiName,
          role,
        });
        applySnapshotToState(response.snapshot);
        return undefined;
      } catch {
        return '添加 AI 角色失败，请确认频道管理员权限。';
      }
    }

    try {
      applyChannelParticipantMutation(
        addAiRoleToChannel({
          actorId: actor.id,
          actorName: actor.name,
          aiMode,
          aiName,
          channel: selectedChannel,
          existingMembers: channelMemberRows,
          now: new Date().toISOString(),
          role,
        }),
      );
      return undefined;
    } catch (error) {
      if (error instanceof Error) {
        return channelInviteErrorMessageByCode[error.message] ?? error.message;
      }

      return '添加 AI 角色失败。';
    }
  };

  return {
    handleAddChannelAiRole,
    handleDecideChannelInvitation,
    handleInviteChannelMember,
    handleRemoveChannelMember,
    handleUpdateChannelMemberRole,
  };
}
