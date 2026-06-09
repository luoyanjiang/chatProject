import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  addAiRoleToChannel,
  buildChannelAiRoleEditorModel,
  buildChannelMemberGovernanceProfile,
  buildChannelMemberRoleEditorModel,
  decideChannelMemberInvitation,
  filterChannelMembersForPanel,
  inviteHumanMemberToChannel,
  removeChannelMemberFromChannel,
  summarizeChannelMemberRoster,
  updateChannelAiRole,
  updateChannelMemberRole,
} from './channelParticipants';
import { buildChannelGovernancePolicy, buildChannelKnowledgePacket, buildChannelWorkspace } from './selectors';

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

  it('marks external collaboration invitees with the channel external organization ref', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales');

    if (!channel) {
      throw new Error('channel fixture was not found');
    }

    const result = inviteHumanMemberToChannel({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      channel: {
        ...channel,
        externalOrgRefs: ['customer:acme'],
        visibility: 'external',
      },
      existingMembers: snapshot.channelMembers,
      memberName: 'ACME 法务',
      now: '2026-05-22T10:09:00.000Z',
      role: '外部法务',
    });

    expect(result.member).toMatchObject({
      externalOrgRef: 'customer:acme',
      invitationStatus: 'pending',
      name: 'ACME 法务',
      role: '外部法务',
    });
  });

  it('accepts, rejects, or revokes pending human member invitations with activity and audit trail', () => {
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
    const revoked = decideChannelMemberInvitation({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      channel,
      decision: 'revoke',
      member: invite.member,
      now: '2026-05-22T10:12:00.000Z',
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
    expect(revoked.member).toMatchObject({
      invitationStatus: 'expired',
      revokedAt: '2026-05-22T10:12:00.000Z',
      presence: 'offline',
    });
    expect(revoked.message.content).toBe('销售负责人 撤回了 运营负责人 的 B2C 频道邀请。');
    expect(revoked.auditEvent).toMatchObject({
      action: 'channel.member_invitation_revoked',
      targetId: invite.member.id,
    });
  });

  it('updates member roles and removes members with channel activity and audit trail', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales');
    const member = snapshot.channelMembers.find((item) => item.id === 'member-product');

    if (!channel || !member) {
      throw new Error('channel fixture was not found');
    }

    const roleUpdate = updateChannelMemberRole({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      channel,
      member,
      now: '2026-05-22T10:13:00.000Z',
      role: '运营协同负责人',
    });
    const removal = removeChannelMemberFromChannel({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      channel,
      member,
      now: '2026-05-22T10:14:00.000Z',
    });

    expect(roleUpdate.member).toMatchObject({
      id: member.id,
      role: '运营协同负责人',
    });
    expect(roleUpdate.message.content).toBe('销售负责人 将 产品经理 的频道角色调整为“运营协同负责人”。');
    expect(roleUpdate.auditEvent).toMatchObject({
      action: 'channel.member_role_updated',
      targetId: member.id,
    });
    expect(removal.channel.members).toBe(channel.members - 1);
    expect(removal.member.id).toBe(member.id);
    expect(removal.message.content).toBe('销售负责人 将 产品经理 移出了 B2C 频道。');
    expect(removal.auditEvent).toMatchObject({
      action: 'channel.member_removed',
      targetId: member.id,
    });
  });

  it('builds a role editor model with suggested roles and governance impact', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const member = snapshot.channelMembers.find((item) => item.id === 'member-product');

    if (!member) {
      throw new Error('member fixture was not found');
    }

    expect(buildChannelMemberRoleEditorModel(member)).toEqual({
      canEdit: true,
      currentRole: '产品负责人',
      governanceImpact: '角色调整会写入频道消息和审计记录，并由频道管理员负责。',
      options: ['产品负责人', '协作成员', '产品经理', '运营协同负责人', '数据分析', '风险审查'],
      placeholder: '输入新的频道角色',
    });
    expect(
      buildChannelMemberRoleEditorModel({
        ...member,
        invitationStatus: 'pending',
        role: '运营协同',
      }),
    ).toMatchObject({
      canEdit: false,
      governanceImpact: '待确认成员接受邀请后才能调整频道角色。',
    });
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

  it('adds a named AI role with a selected participation mode', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales');

    if (!channel) {
      throw new Error('channel fixture was not found');
    }

    const result = addAiRoleToChannel({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      aiMode: '响应',
      aiName: 'AI 增长分析师',
      channel,
      existingMembers: snapshot.channelMembers,
      now: '2026-05-22T10:16:00.000Z',
      role: '增长分析',
    });

    expect(result.member).toMatchObject({
      aiMode: '响应',
      kind: 'ai',
      name: 'AI 增长分析师',
      role: '增长分析',
    });
    expect(result.message.content).toBe('销售负责人 添加了 AI 增长分析师，角色为增长分析，默认以响应模式参与。');
    expect(() =>
      addAiRoleToChannel({
        actorId: 'member-sales-owner',
        actorName: '销售负责人',
        aiName: ' AI 增长分析师 ',
        channel,
        existingMembers: [...snapshot.channelMembers, result.member],
        now: '2026-05-22T10:17:00.000Z',
        role: '增长分析',
      }),
    ).toThrow('Member already exists in channel.');
  });

  it('updates an AI role and participation mode with channel activity and audit trail', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales');
    const member = snapshot.channelMembers.find((item) => item.id === 'member-ai-expert');

    if (!channel || !member) {
      throw new Error('AI member fixture was not found');
    }

    const result = updateChannelAiRole({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      aiMode: '响应',
      channel,
      member,
      now: '2026-05-22T10:20:00.000Z',
      role: '行业洞察',
    });

    expect(result.member).toMatchObject({
      id: 'member-ai-expert',
      aiMode: '响应',
      kind: 'ai',
      role: '行业洞察',
    });
    expect(result.message.content).toBe('销售负责人 将 AI 专家同事 的 AI 角色调整为“行业洞察”，参与模式为“响应”。');
    expect(result.auditEvent).toMatchObject({
      action: 'channel.ai_role_updated',
      targetId: 'member-ai-expert',
      targetType: 'ChannelMember',
    });
  });

  it('builds an AI role editor model with mode options and governance impact', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const aiMember = snapshot.channelMembers.find((item) => item.id === 'member-ai-expert');
    const humanMember = snapshot.channelMembers.find((item) => item.id === 'member-product');

    if (!aiMember || !humanMember) {
      throw new Error('member fixture was not found');
    }

    expect(buildChannelAiRoleEditorModel(aiMember)).toEqual({
      canEdit: true,
      currentMode: '协作',
      currentRole: '专家同事',
      governanceImpact: 'AI 角色和参与模式调整会写入频道消息与审计记录，高风险动作仍需频道管理员审批。',
      modeOptions: ['观察', '响应', '协作', '主持'],
      roleOptions: ['专家同事', '研究员', '增长分析', '风险审查', '主持/总结'],
    });
    expect(buildChannelAiRoleEditorModel(humanMember)).toMatchObject({
      canEdit: false,
      governanceImpact: '只有 AI 频道成员可以调整 AI 参与模式。',
    });
  });

  it('summarizes and filters channel members for the scalable member panel', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const salesMembers = snapshot.channelMembers.filter((member) => member.channelId === 'channel-sales');
    const pendingInvite = inviteHumanMemberToChannel({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      channel: snapshot.channels.find((item) => item.id === 'channel-sales')!,
      existingMembers: snapshot.channelMembers,
      memberName: '运营负责人',
      now: '2026-05-22T10:18:00.000Z',
      role: '运营协同',
    }).member;
    const externalGuest = {
      ...pendingInvite,
      externalOrgRef: 'customer:acme',
      id: 'member-acme-buyer',
      invitationStatus: 'accepted' as const,
      joinedAt: '2026-05-22T10:20:00.000Z',
      name: 'ACME 采购',
      role: '外部客户',
    };
    const roster = [...salesMembers, pendingInvite, externalGuest];

    expect(summarizeChannelMemberRoster(roster)).toEqual({
      admins: 1,
      ai: 2,
      externalGuests: 1,
      humans: 5,
      pending: 1,
      total: 7,
    });
    expect(filterChannelMembersForPanel(roster, 'ai').map((member) => member.kind)).toEqual(['ai', 'ai']);
    expect(filterChannelMembersForPanel(roster, 'pending')).toEqual([pendingInvite]);
    expect(filterChannelMembersForPanel(roster, 'external')).toEqual([externalGuest]);
    expect(filterChannelMembersForPanel(roster, 'all', '运营')).toEqual([pendingInvite]);
    expect(filterChannelMembersForPanel(roster, 'all', 'acme')).toEqual([externalGuest]);
    expect(filterChannelMembersForPanel(roster, 'ai', '专家').map((member) => member.name)).toEqual(['AI 专家同事']);
    expect(filterChannelMembersForPanel(roster, 'human', 'online').map((member) => member.name)).toEqual([
      '销售负责人',
      '客户成功',
    ]);
  });

  it('explains member and AI governance capabilities for the member panel', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales');

    if (!channel) {
      throw new Error('channel fixture was not found');
    }

    const pendingInvite = inviteHumanMemberToChannel({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      channel,
      existingMembers: snapshot.channelMembers,
      memberName: '运营负责人',
      now: '2026-05-22T10:18:00.000Z',
      role: '运营协同',
    }).member;
    const members = [...snapshot.channelMembers, pendingInvite];
    const workspace = buildChannelWorkspace(
      channel,
      members,
      snapshot.channelMessages,
      snapshot.topics,
      snapshot.cognitiveDiffs,
      snapshot.actions,
    );
    const summary = {
      channelId: channel.id,
      consensus: [],
      evidenceTrailCount: 0,
      knowledgeCandidates: [],
      openQuestions: [],
      primaryTheme: 'ROI 证明材料',
      relatedIdeas: [],
      relationships: [],
      scenarios: [],
      tacitPatterns: [],
      updatedAt: '2026-05-22T10:20:00.000Z',
    };
    const packet = buildChannelKnowledgePacket(
      workspace,
      summary,
      [],
      snapshot.knowledgeCandidates,
      '2026-05-22T10:20:00.000Z',
    );
    const policy = buildChannelGovernancePolicy(workspace, packet);

    expect(buildChannelMemberGovernanceProfile(workspace.admins[0], policy)).toMatchObject({
      allowedActions: expect.arrayContaining(['邀请成员', '管理 AI 角色', '确认知识入库', '审批高风险动作']),
      approvalHint: '该成员可作为审批链中的频道确认人。',
      governanceRole: 'channel_admin',
      statusLabel: '已加入',
    });
    expect(buildChannelMemberGovernanceProfile(workspace.aiParticipants[0], policy)).toMatchObject({
      allowedActions: expect.arrayContaining(['观察频道信息', '@ 请求时响应', '主动提出洞察', '提议知识候选']),
      restrictedActions: expect.arrayContaining(['确认知识入库', '审批高风险动作', '外部系统写入']),
      governanceRole: 'ai_expert_colleague',
      participationMode: '协作',
    });
    expect(buildChannelMemberGovernanceProfile(pendingInvite, policy)).toMatchObject({
      allowedActions: [],
      approvalHint: '接受邀请后才会出现在权限矩阵中；频道管理员可撤回邀请。',
      governanceRole: 'invited_member',
      statusLabel: '待确认邀请',
    });
  });
});
