import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  addAiRoleToChannel,
  decideChannelMemberInvitation,
  inviteHumanMemberToChannel,
} from './channelParticipants';

describe('channel participant mutations', () => {
  it('invites a human member with a channel activity message and audit event', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales');

    if (!channel) {
      throw new Error('channel fixture was not found');
    }

    const result = inviteHumanMemberToChannel({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      channel,
      existingMembers: snapshot.channelMembers,
      now: '2026-05-22T10:05:00.000Z',
    });

    expect(result.member).toMatchObject({
      id: 'member-channel-sales-human-4',
      channelId: 'channel-sales',
      invitationStatus: 'pending',
      invitedAt: '2026-05-22T10:05:00.000Z',
      invitedBy: 'member-sales-owner',
      kind: 'human',
      name: '协作成员 4',
      presence: 'offline',
      role: '待确认成员',
    });
    expect(result.channel.members).toBe(channel.members + 1);
    expect(result.message).toMatchObject({
      channelId: 'channel-sales',
      kind: 'action_card',
      content: '销售负责人 邀请了 协作成员 4 加入频道，等待本人确认。',
    });
    expect(result.auditEvent).toMatchObject({
      action: 'channel.member_invited',
      actor: '销售负责人',
      targetId: 'member-channel-sales-human-4',
      targetType: 'ChannelMember',
    });
  });

  it('invites a named human member with the selected role', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales');

    if (!channel) {
      throw new Error('channel fixture was not found');
    }

    const result = inviteHumanMemberToChannel({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      channel,
      existingMembers: snapshot.channelMembers,
      memberName: '运营负责人',
      now: '2026-05-22T10:08:00.000Z',
      role: '运营协同',
    });

    expect(result.member).toMatchObject({
      id: 'member-channel-sales-human-4',
      name: '运营负责人',
      role: '运营协同',
      presence: 'offline',
    });
    expect(result.message.content).toBe('销售负责人 邀请了 运营负责人 以“运营协同”身份加入频道，等待本人确认。');
    expect(result.auditEvent.summary).toBe('销售负责人 邀请 运营负责人 加入 B2C');
  });

  it('accepts or rejects pending human member invitations with activity and audit trail', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales');

    if (!channel) {
      throw new Error('channel fixture was not found');
    }

    const invite = inviteHumanMemberToChannel({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      channel,
      existingMembers: snapshot.channelMembers,
      memberName: '运营负责人',
      now: '2026-05-22T10:08:00.000Z',
      role: '运营协同',
    });
    const accepted = decideChannelMemberInvitation({
      actorId: invite.member.id,
      actorName: '运营负责人',
      channel,
      decision: 'accept',
      member: invite.member,
      now: '2026-05-22T10:10:00.000Z',
    });
    const rejected = decideChannelMemberInvitation({
      actorId: invite.member.id,
      actorName: '运营负责人',
      channel,
      decision: 'reject',
      member: invite.member,
      now: '2026-05-22T10:11:00.000Z',
    });

    expect(accepted.member).toMatchObject({
      invitationStatus: 'accepted',
      joinedAt: '2026-05-22T10:10:00.000Z',
      presence: 'online',
    });
    expect(accepted.message.content).toBe('运营负责人 接受了 B2C 频道邀请。');
    expect(accepted.auditEvent).toMatchObject({
      action: 'channel.member_invitation_accepted',
      targetId: invite.member.id,
    });
    expect(rejected.member).toMatchObject({
      invitationStatus: 'rejected',
      rejectedAt: '2026-05-22T10:11:00.000Z',
      presence: 'offline',
    });
    expect(rejected.message.content).toBe('运营负责人 拒绝了 B2C 频道邀请。');
  });

  it('rejects blank invitee names and duplicate channel members', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales');

    if (!channel) {
      throw new Error('channel fixture was not found');
    }

    expect(() =>
      inviteHumanMemberToChannel({
        actorId: 'member-sales-owner',
        actorName: '销售负责人',
        channel,
        existingMembers: snapshot.channelMembers,
        memberName: '   ',
        now: '2026-05-22T10:08:00.000Z',
      }),
    ).toThrow('Member name is required.');

    expect(() =>
      inviteHumanMemberToChannel({
        actorId: 'member-sales-owner',
        actorName: '销售负责人',
        channel,
        existingMembers: snapshot.channelMembers,
        memberName: ' 产品经理 ',
        now: '2026-05-22T10:08:00.000Z',
      }),
    ).toThrow('Member already exists in channel.');
  });

  it('adds an AI research role as an online AI participant with audit trail', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales');

    if (!channel) {
      throw new Error('channel fixture was not found');
    }

    const result = addAiRoleToChannel({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      channel,
      existingMembers: snapshot.channelMembers,
      now: '2026-05-22T10:06:00.000Z',
      role: '研究员',
    });

    expect(result.member).toMatchObject({
      id: 'member-channel-sales-ai-3',
      channelId: 'channel-sales',
      kind: 'ai',
      name: 'AI 研究员 3',
      presence: 'online',
      role: '研究员',
      aiMode: '协作',
    });
    expect(result.channel.members).toBe(channel.members + 1);
    expect(result.message.content).toBe('销售负责人 添加了 AI 研究员 3，角色为研究员，默认以协作模式参与。');
    expect(result.auditEvent).toMatchObject({
      action: 'channel.ai_role_added',
      targetId: 'member-channel-sales-ai-3',
      targetType: 'ChannelMember',
    });
  });
});
