import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import { evaluateGovernanceEnforcement } from './governanceEnforcement';

describe('governance enforcement', () => {
  it('allows only channel admins to approve channel knowledge and idea recommendations', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');

    expect(
      evaluateGovernanceEnforcement({
        operation: 'channel_knowledge_packet_review',
        actor: '销售负责人',
        channelId: 'channel-sales',
        channelMembers: snapshot.channelMembers,
      }),
    ).toMatchObject({
      allowed: true,
      actorRole: 'channel_admin',
    });
    expect(
      evaluateGovernanceEnforcement({
        operation: 'channel_idea_candidate_review',
        actor: '产品经理',
        channelId: 'channel-sales',
        channelMembers: snapshot.channelMembers,
      }),
    ).toMatchObject({
      allowed: false,
      requiredRole: 'channel_admin',
    });
    expect(
      evaluateGovernanceEnforcement({
        operation: 'channel_idea_candidate_review',
        actor: 'AI 专家同事',
        channelId: 'channel-sales',
        channelMembers: snapshot.channelMembers,
      }),
    ).toMatchObject({
      allowed: false,
      actorRole: 'ai_expert_colleague',
    });
    expect(
      evaluateGovernanceEnforcement({
        operation: 'idea_owner_assignment',
        actor: '产品经理',
        channelId: 'channel-sales',
        channelMembers: snapshot.channelMembers,
      }),
    ).toMatchObject({
      allowed: false,
      requiredRole: 'channel_admin',
    });
  });

  it('requires an approval-capable actor for high-risk actions while allowing low-risk actions', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');

    expect(
      evaluateGovernanceEnforcement({
        operation: 'high_risk_action_decision',
        actor: '产品经理',
        riskLevel: 'L3',
        channelMembers: snapshot.channelMembers,
      }),
    ).toMatchObject({
      allowed: false,
      requiredRole: 'approval_operator',
    });
    expect(
      evaluateGovernanceEnforcement({
        operation: 'high_risk_action_decision',
        actor: '销售负责人',
        riskLevel: 'L3',
        channelMembers: snapshot.channelMembers,
      }),
    ).toMatchObject({
      allowed: true,
      actorRole: 'channel_admin',
    });
    expect(
      evaluateGovernanceEnforcement({
        operation: 'high_risk_action_decision',
        actor: '产品经理',
        riskLevel: 'L1',
        channelMembers: snapshot.channelMembers,
      }),
    ).toMatchObject({
      allowed: true,
      requiredApproval: false,
    });
  });

  it('requires channel admins for member and AI role governance operations', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');

    expect(
      evaluateGovernanceEnforcement({
        operation: 'channel_member_invite',
        actor: '销售负责人',
        channelId: 'channel-sales',
        channelMembers: snapshot.channelMembers,
      }),
    ).toMatchObject({
      allowed: true,
      actorRole: 'channel_admin',
      requiredRole: 'channel_admin',
    });
    expect(
      evaluateGovernanceEnforcement({
        operation: 'channel_member_manage',
        actor: '产品经理',
        channelId: 'channel-sales',
        channelMembers: snapshot.channelMembers,
      }),
    ).toMatchObject({
      allowed: false,
      actorRole: 'channel_member',
      requiredRole: 'channel_admin',
      requiredApproval: true,
    });
    expect(
      evaluateGovernanceEnforcement({
        operation: 'channel_ai_role_manage',
        actor: 'AI 专家同事',
        channelId: 'channel-sales',
        channelMembers: snapshot.channelMembers,
      }),
    ).toMatchObject({
      allowed: false,
      actorRole: 'ai_expert_colleague',
      requiredRole: 'channel_admin',
    });
  });
});
