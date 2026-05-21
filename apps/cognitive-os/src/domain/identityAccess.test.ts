import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  buildWorkspaceUsersFromChannelMembers,
  createAdminApprovalToken,
  resolveChannelAccessContext,
  verifyAdminApprovalToken,
} from './identityAccess';

describe('identity access', () => {
  it('derives workspace users and channel roles from channel membership', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const users = buildWorkspaceUsersFromChannelMembers(snapshot.channelMembers);
    const context = resolveChannelAccessContext({
      channelId: 'channel-sales',
      channelMembers: snapshot.channelMembers,
      userId: 'member-sales-owner',
      users,
    });

    expect(users.map((user) => user.id)).toContain('member-sales-owner');
    expect(context).toMatchObject({
      userId: 'member-sales-owner',
      channelId: 'channel-sales',
      role: 'channel_admin',
      canInviteMembers: true,
      canApproveKnowledge: true,
      canApproveHighRiskActions: true,
    });
  });

  it('creates verifiable admin approval tokens with expiry and operation scope', () => {
    const token = createAdminApprovalToken({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      issuedAt: '2026-05-21T12:00:00.000Z',
      operation: 'channel_idea_candidate_review',
      ttlMinutes: 15,
      workspaceId: 'ws-identity',
    });

    expect(
      verifyAdminApprovalToken(token.token, {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        now: '2026-05-21T12:10:00.000Z',
        operation: 'channel_idea_candidate_review',
        workspaceId: 'ws-identity',
      }),
    ).toMatchObject({
      valid: true,
      reason: 'approval_token_valid',
    });
    expect(
      verifyAdminApprovalToken(token.token, {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        now: '2026-05-21T12:20:00.000Z',
        operation: 'channel_idea_candidate_review',
        workspaceId: 'ws-identity',
      }),
    ).toMatchObject({
      valid: false,
      reason: 'approval_token_expired',
    });
  });
});
