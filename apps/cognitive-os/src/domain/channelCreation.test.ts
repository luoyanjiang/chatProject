import { describe, expect, it } from 'vitest';

import { createInitialCognitiveOsSnapshot } from './mockApi';
import { createChannelFromManagement } from './channelCreation';

describe('channel creation', () => {
  it('creates a joined and followed domain channel with creator admin traceability', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:30:00.000Z');

    const result = createChannelFromManagement({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      existingChannels: snapshot.channels,
      group: 'domain',
      name: '数据治理',
      now: '2026-05-22T10:30:00.000Z',
      summary: '沉淀数据指标、口径、埋点和治理方法。',
    });

    expect(result.channel).toMatchObject({
      id: 'channel-domain-10',
      name: '数据治理',
      type: '领域型',
      status: 'Active',
      aiMode: '协作',
      members: 1,
      summary: '沉淀数据指标、口径、埋点和治理方法。',
    });
    expect(result.adminMember).toMatchObject({
      id: 'member-channel-domain-10-owner',
      channelId: 'channel-domain-10',
      name: '销售负责人',
      role: '频道创建者',
      kind: 'human',
      isAdmin: true,
    });
    expect(result.preference).toEqual({
      channelId: 'channel-domain-10',
      isJoined: true,
      isFollowed: true,
      isPinned: false,
      lastVisitedAt: '2026-05-22T10:30:00.000Z',
    });
    expect(result.message.content).toContain('创建了领域频道“数据治理”');
    expect(result.auditEvent).toMatchObject({
      action: 'channel.created',
      actor: '销售负责人',
      targetId: 'channel-domain-10',
      targetType: 'Channel',
    });
  });

  it('creates a department channel with default summary when no summary is provided', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:30:00.000Z');

    const result = createChannelFromManagement({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      existingChannels: snapshot.channels,
      group: 'department',
      name: '增长策略',
      now: '2026-05-22T10:30:00.000Z',
    });

    expect(result.channel).toMatchObject({
      id: 'channel-department-10',
      name: '增长策略',
      type: '部门型',
      summary: '围绕增长策略的职责协作、跨领域支持、问题响应和部门治理进行沉淀。',
    });
    expect(result.message.content).toContain('创建了部门频道“增长策略”');
  });

  it('rejects blank channel names before creating trace records', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-22T10:30:00.000Z');

    expect(() =>
      createChannelFromManagement({
        actorId: 'member-sales-owner',
        actorName: '销售负责人',
        existingChannels: snapshot.channels,
        group: 'domain',
        name: '   ',
        now: '2026-05-22T10:30:00.000Z',
      }),
    ).toThrow('Channel name is required.');
  });
});
