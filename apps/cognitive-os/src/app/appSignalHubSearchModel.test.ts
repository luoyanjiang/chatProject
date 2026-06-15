import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../domain/mockApi';
import type { UserChannelPreference } from '../domain/workspaceNavigation';
import { buildSignalHubSearchViewModel } from './appSignalHubSearchModel';

describe('buildSignalHubSearchViewModel', () => {
  it('provides a permission trace builder for answer generation', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T10:00:00.000Z');
    snapshot.channels = [
      ...snapshot.channels,
      {
        aiMode: '观察',
        id: 'channel-private-margin',
        members: 3,
        name: '内部折扣底线',
        status: 'Active',
        summary: '内部私有频道，讨论折扣底线。',
        type: '部门型',
        visibility: 'private',
      },
    ];
    snapshot.channelMessages = [
      ...snapshot.channelMessages,
      {
        authorId: 'member-sales-owner',
        authorKind: 'human',
        authorName: '销售负责人',
        authorRole: '频道管理员',
        channelId: 'channel-sales',
        content: 'renewal risk 需要销售团队补齐 ROI 证明。',
        createdAt: '2026-06-15T10:01:00.000Z',
        id: 'message-sales-renewal-risk',
        kind: 'message',
      },
      {
        authorId: 'member-finance',
        authorKind: 'human',
        authorName: '财务负责人',
        authorRole: '内部审批',
        channelId: 'channel-private-margin',
        content: 'renewal risk 涉及私有折扣底线。',
        createdAt: '2026-06-15T10:02:00.000Z',
        id: 'message-private-renewal-risk',
        kind: 'message',
      },
    ];
    const userChannelPreferences: Record<string, UserChannelPreference> = {
      'channel-sales': {
        channelId: 'channel-sales',
        isFollowed: false,
        isJoined: true,
        isPinned: false,
        lastVisitedAt: '2026-06-15T10:00:00.000Z',
        notificationLevel: 'all',
      },
    };

    const model = buildSignalHubSearchViewModel({
      channelRows: snapshot.channels,
      selectedChannelId: 'channel-sales',
      snapshot,
      userChannelPreferences,
    });

    const trace = model.signalHubSearchPermissionTraceForQuery('renewal risk');

    expect(trace).toMatchObject({
      filteredCandidateCount: 1,
      filteredPermissionScope: ['channel:channel-private-margin'],
      query: 'renewal risk',
      visibleCandidateCount: 1,
      visiblePermissionScope: ['channel:channel-sales'],
    });
    expect(trace.filteredCandidates[0]).toMatchObject({
      channelId: 'channel-private-margin',
      kind: 'message',
      requiredPermission: 'channel.read',
    });
  });
});
