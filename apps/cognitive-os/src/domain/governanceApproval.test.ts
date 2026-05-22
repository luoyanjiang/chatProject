import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import { applyGovernanceApprovalDecision } from './governanceApproval';
import { createGovernanceApprovalOutboxItem } from './workflowOutbox';

describe('governance approval decisions', () => {
  it('executes a blocked channel invitation when a channel admin approves it', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const approvalItem = createGovernanceApprovalOutboxItem(
      {
        actor: '产品经理',
        actorRole: 'channel_member',
        allowed: false,
        operation: 'channel_member_invite',
        reason: '频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。',
        requiredApproval: true,
        requiredRole: 'channel_admin',
      },
      {
        channelId: 'channel-sales',
        requestPayload: {
          memberName: '运营负责人',
          role: '运营协同',
        },
        requestedActionLabel: '邀请运营负责人加入频道',
        targetId: 'channel-sales',
        targetType: 'ChannelMember',
      },
      '2026-05-22T10:01:00.000Z',
    );

    const result = applyGovernanceApprovalDecision({
      actorId: 'member-sales-owner',
      decision: 'approve',
      now: '2026-05-22T10:05:00.000Z',
      outboxItemId: approvalItem.id,
      snapshot: {
        ...snapshot,
        workflowOutboxItems: [approvalItem],
      },
    });

    const nextApprovalItem = result.snapshot.workflowOutboxItems[0];
    expect(result.snapshot.channelMembers.some((member) => member.name === '运营负责人')).toBe(true);
    expect(nextApprovalItem.status).toBe('succeeded');
    expect(nextApprovalItem.payload).toMatchObject({
      approvalDecision: 'approved',
      reviewedBy: '销售负责人',
      reviewedById: 'member-sales-owner',
    });
    expect(result.auditEvents.map((event) => event.action)).toEqual([
      'governance.approval_approved',
      'channel.member_invited',
    ]);
  });

  it('closes a blocked governance request without executing it when a channel admin rejects it', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const approvalItem = createGovernanceApprovalOutboxItem(
      {
        actor: '产品经理',
        actorRole: 'channel_member',
        allowed: false,
        operation: 'channel_member_invite',
        reason: '频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。',
        requiredApproval: true,
        requiredRole: 'channel_admin',
      },
      {
        channelId: 'channel-sales',
        requestPayload: {
          memberName: '运营负责人',
          role: '运营协同',
        },
        requestedActionLabel: '邀请运营负责人加入频道',
        targetId: 'channel-sales',
        targetType: 'ChannelMember',
      },
      '2026-05-22T10:01:00.000Z',
    );

    const result = applyGovernanceApprovalDecision({
      actorId: 'member-sales-owner',
      decision: 'reject',
      now: '2026-05-22T10:05:00.000Z',
      outboxItemId: approvalItem.id,
      rejectionReason: '频道已有同职责负责人',
      snapshot: {
        ...snapshot,
        workflowOutboxItems: [approvalItem],
      },
    });

    const nextApprovalItem = result.snapshot.workflowOutboxItems[0];
    expect(result.snapshot.channelMembers.some((member) => member.name === '运营负责人')).toBe(false);
    expect(nextApprovalItem.status).toBe('succeeded');
    expect(nextApprovalItem.payload).toMatchObject({
      approvalDecision: 'rejected',
      rejectionReason: '频道已有同职责负责人',
      reviewedBy: '销售负责人',
    });
    expect(result.auditEvents.map((event) => event.action)).toEqual(['governance.approval_rejected']);
  });

  it('requires a rejection reason before closing a blocked governance request', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const approvalItem = createGovernanceApprovalOutboxItem(
      {
        actor: '产品经理',
        actorRole: 'channel_member',
        allowed: false,
        operation: 'channel_member_invite',
        reason: '频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。',
        requiredApproval: true,
        requiredRole: 'channel_admin',
      },
      {
        channelId: 'channel-sales',
        requestPayload: {
          memberName: '运营负责人',
          role: '运营协同',
        },
        requestedActionLabel: '邀请运营负责人加入频道',
        targetId: 'channel-sales',
        targetType: 'ChannelMember',
      },
      '2026-05-22T10:01:00.000Z',
    );

    expect(() =>
      applyGovernanceApprovalDecision({
        actorId: 'member-sales-owner',
        decision: 'reject',
        now: '2026-05-22T10:05:00.000Z',
        outboxItemId: approvalItem.id,
        snapshot: {
          ...snapshot,
          workflowOutboxItems: [approvalItem],
        },
      }),
    ).toThrow('Rejection reason is required.');
  });

  it('executes a blocked channel member role update when approved', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const approvalItem = createGovernanceApprovalOutboxItem(
      {
        actor: '产品经理',
        actorRole: 'channel_member',
        allowed: false,
        operation: 'channel_member_manage',
        reason: '频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。',
        requiredApproval: true,
        requiredRole: 'channel_admin',
      },
      {
        channelId: 'channel-sales',
        requestPayload: {
          memberId: 'member-cs',
          method: 'PATCH',
          role: '运营协同负责人',
        },
        requestedActionLabel: '调整客户成功频道角色',
        targetId: 'member-cs',
        targetType: 'ChannelMember',
      },
      '2026-05-22T10:01:00.000Z',
    );

    const result = applyGovernanceApprovalDecision({
      actorId: 'member-sales-owner',
      decision: 'approve',
      now: '2026-05-22T10:05:00.000Z',
      outboxItemId: approvalItem.id,
      snapshot: {
        ...snapshot,
        workflowOutboxItems: [approvalItem],
      },
    });

    expect(result.snapshot.channelMembers.find((member) => member.id === 'member-cs')?.role).toBe(
      '运营协同负责人',
    );
    expect(result.snapshot.workflowOutboxItems[0].payload).toMatchObject({
      approvalDecision: 'approved',
      reviewedBy: '销售负责人',
    });
    expect(result.auditEvents.map((event) => event.action)).toEqual([
      'governance.approval_approved',
      'channel.member_role_updated',
    ]);
  });

  it('executes a blocked AI role update when approved', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:00:00.000Z');
    const approvalItem = createGovernanceApprovalOutboxItem(
      {
        actor: '产品经理',
        actorRole: 'channel_member',
        allowed: false,
        operation: 'channel_ai_role_manage',
        reason: '频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。',
        requiredApproval: true,
        requiredRole: 'channel_admin',
      },
      {
        channelId: 'channel-sales',
        requestPayload: {
          aiMode: '响应',
          memberId: 'member-ai-expert',
          method: 'PATCH',
          role: '行业洞察',
        },
        requestedActionLabel: '调整 AI 专家同事 AI 角色',
        targetId: 'member-ai-expert',
        targetType: 'ChannelMember',
      },
      '2026-05-22T10:01:00.000Z',
    );

    const result = applyGovernanceApprovalDecision({
      actorId: 'member-sales-owner',
      decision: 'approve',
      now: '2026-05-22T10:05:00.000Z',
      outboxItemId: approvalItem.id,
      snapshot: {
        ...snapshot,
        workflowOutboxItems: [approvalItem],
      },
    });

    expect(result.snapshot.channelMembers.find((member) => member.id === 'member-ai-expert')).toMatchObject({
      aiMode: '响应',
      role: '行业洞察',
    });
    expect(result.auditEvents.map((event) => event.action)).toEqual([
      'governance.approval_approved',
      'channel.ai_role_updated',
    ]);
  });
});
