import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import { buildProjectApprovalGrantRequest } from './projectApprovalFlow';

describe('project approval flow', () => {
  it('selects the source channel admin as the scoped project approval actor', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi');

    if (!idea) {
      throw new Error('fixture idea was not found');
    }

    const request = buildProjectApprovalGrantRequest({
      channelMembers: snapshot.channelMembers,
      idea,
      operation: 'project_approve',
      ttlMinutes: 45,
      workspaceId: 'ws-approval',
    });

    expect(request).toEqual({
      channelId: 'channel-sales',
      operation: 'project_approve',
      ttlMinutes: 45,
      userId: 'member-sales-owner',
    });
  });

  it('returns undefined when the idea source channel has no human administrator', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T08:00:00.000Z');
    const idea = {
      ...snapshot.ideas[0],
      sourceChannelId: 'channel-without-admin',
    };

    expect(
      buildProjectApprovalGrantRequest({
        channelMembers: snapshot.channelMembers,
        idea,
        operation: 'project_approve',
        workspaceId: 'ws-approval',
      }),
    ).toBeUndefined();
  });
});
