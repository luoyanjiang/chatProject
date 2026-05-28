import { describe, expect, it } from 'vitest';
import { buildChannelDiscussion, closeChannelDiscussion } from './channelDiscussions';

describe('channel discussions', () => {
  it('builds an open discussion with deterministic references and defaults', () => {
    const discussion = buildChannelDiscussion({
      actorId: 'channel-admin',
      channelId: 'channel-sales',
      now: '2026-05-28T02:00:00.000Z',
      sourceRefs: ['channel-message:message-sales-1'],
      title: 'ROI 材料讨论',
      topic: '预算委员会转述材料',
    });

    expect(discussion).toMatchObject({
      id: 'discussion-channel-sales-channel-message-message-sales-1',
      parentChannelId: 'channel-sales',
      status: 'open',
      outcome: 'none',
    });
    expect(discussion).toEqual({
      id: 'discussion-channel-sales-channel-message-message-sales-1',
      parentChannelId: 'channel-sales',
      sourceRefs: ['channel-message:message-sales-1'],
      title: 'ROI 材料讨论',
      topic: '预算委员会转述材料',
      sensitivity: 'internal',
      participantIds: ['channel-admin'],
      status: 'open',
      outcome: 'none',
      linkedSignalIds: [],
      linkedOpportunityIds: [],
      linkedIdeaIds: [],
      createdBy: 'channel-admin',
      createdAt: '2026-05-28T02:00:00.000Z',
    });
  });

  it('closes a discussion with the selected outcome and linked artifacts', () => {
    const discussion = buildChannelDiscussion({
      actorId: 'channel-admin',
      channelId: 'channel-sales',
      now: '2026-05-28T02:00:00.000Z',
      sourceRefs: ['channel-message:message-sales-1'],
      title: 'ROI 材料讨论',
      topic: '预算委员会转述材料',
      participantIds: ['sales-lead', 'channel-admin'],
      sensitivity: 'restricted',
    });

    const closed = closeChannelDiscussion({
      discussion,
      now: '2026-05-28T03:00:00.000Z',
      outcome: 'idea_candidate',
      linkedSignalIds: ['signal-roi'],
      linkedOpportunityIds: ['opp-budget-roi'],
      linkedIdeaIds: ['idea-roi'],
    });

    expect(closed).toEqual({
      ...discussion,
      status: 'closed',
      outcome: 'idea_candidate',
      linkedSignalIds: ['signal-roi'],
      linkedOpportunityIds: ['opp-budget-roi'],
      linkedIdeaIds: ['idea-roi'],
      closedAt: '2026-05-28T03:00:00.000Z',
    });
  });

  it('uses a deterministic fallback id segment when source refs are empty', () => {
    const discussion = buildChannelDiscussion({
      actorId: 'channel-admin',
      channelId: 'channel-sales',
      now: '2026-05-28T02:00:00.000Z',
      sourceRefs: [],
      title: '手动讨论',
      topic: '预算委员会转述材料',
    });

    expect(discussion.id).toBe('discussion-channel-sales-manual');
  });

  it('compacts and joins multiple source refs deterministically', () => {
    const discussion = buildChannelDiscussion({
      actorId: 'channel-admin',
      channelId: 'channel-sales',
      now: '2026-05-28T02:00:00.000Z',
      sourceRefs: ['channel-message:message-sales-1', 'thread/message sales 2'],
      title: 'ROI 材料讨论',
      topic: '预算委员会转述材料',
    });

    expect(discussion.id).toBe(
      'discussion-channel-sales-channel-message-message-sales-1-thread-message-sales-2',
    );
  });

  it('defensively copies caller-owned arrays when building and closing discussions', () => {
    const sourceRefs = ['channel-message:message-sales-1'];
    const linkedSignalIds = ['signal-roi'];
    const linkedOpportunityIds = ['opp-budget-roi'];
    const linkedIdeaIds = ['idea-roi'];
    const discussion = buildChannelDiscussion({
      actorId: 'channel-admin',
      channelId: 'channel-sales',
      now: '2026-05-28T02:00:00.000Z',
      sourceRefs,
      title: 'ROI 材料讨论',
      topic: '预算委员会转述材料',
    });
    const closed = closeChannelDiscussion({
      discussion,
      now: '2026-05-28T03:00:00.000Z',
      outcome: 'idea_candidate',
      linkedSignalIds,
      linkedOpportunityIds,
      linkedIdeaIds,
    });

    sourceRefs.push('channel-message:message-sales-2');
    linkedSignalIds.push('signal-follow-up');
    linkedOpportunityIds.push('opp-follow-up');
    linkedIdeaIds.push('idea-follow-up');

    expect(discussion.sourceRefs).toEqual(['channel-message:message-sales-1']);
    expect(closed.linkedSignalIds).toEqual(['signal-roi']);
    expect(closed.linkedOpportunityIds).toEqual(['opp-budget-roi']);
    expect(closed.linkedIdeaIds).toEqual(['idea-roi']);
  });
});
