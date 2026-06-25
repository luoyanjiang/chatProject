import { describe, expect, it } from 'vitest';

import { createInitialCognitiveOsSnapshot } from './mockApi';
import { createChannelFromManagement, createProjectChannelFromDomain } from './channelCreation';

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
    const channelId = result.channel.id;

    expect(result.channel).toMatchObject({
      name: '数据治理',
      type: '领域型',
      status: 'Active',
      aiMode: '协作',
      members: 1,
      summary: '沉淀数据指标、口径、埋点和治理方法。',
    });
    expect(channelId).toMatch(/^channel-domain-\d+$/);
    expect(result.adminMember).toMatchObject({
      id: `member-${channelId}-owner`,
      channelId,
      name: '销售负责人',
      role: '频道创建者',
      kind: 'human',
      isAdmin: true,
    });
    expect(result.preference).toEqual({
      channelId,
      isJoined: true,
      isFollowed: true,
      isPinned: false,
      lastVisitedAt: '2026-05-22T10:30:00.000Z',
    });
    expect(result.message.content).toContain('创建了领域频道“数据治理”');
    expect(result.auditEvent).toMatchObject({
      action: 'channel.created',
      actor: '销售负责人',
      targetId: channelId,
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
    const channelId = result.channel.id;

    expect(result.channel).toMatchObject({
      name: '增长策略',
      type: '部门型',
      summary: '围绕增长策略的职责协作、跨领域支持、问题响应和部门治理进行沉淀。',
    });
    expect(channelId).toMatch(/^channel-department-\d+$/);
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

  it('creates a project channel under a business domain without turning project management into a work channel', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-24T10:00:00.000Z');

    const result = createProjectChannelFromDomain({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      existingChannels: snapshot.channels,
      name: '自营收车',
      now: '2026-06-24T10:00:00.000Z',
      parentDomainChannelId: 'channel-owned',
      summary: '围绕自营收车项目讨论、BRD、需求拆解和执行协作。',
    });
    const channelId = result.channel.id;

    expect(result.channel).toMatchObject({
      defaultWorkspaceTab: 'discussion',
      name: '自营收车',
      summary: '围绕自营收车项目讨论、BRD、需求拆解和执行协作。',
      templateKind: 'project_handoff',
      type: '项目型',
    });
    expect(channelId).toMatch(/^channel-project-\d+$/);
    expect(result.channel.sectionIds).toContain('channel-owned');
    expect(result.defaultCanvas).toMatchObject({
      channelId,
      directoryPath: ['频道文档', '项目立项'],
      title: '项目业务需求文档',
    });
    expect(result.defaultCanvas?.sourceRefs).toContain('template:channel_canvas:project_brd');
    expect(result.defaultCanvasBlocks?.map((block) => block.title)).toEqual(
      expect.arrayContaining(['市场机会', '核心假设证据', '里程碑计划', '完成标准']),
    );
    expect(result.defaultCanvasBlocks?.every((block) =>
      block.sourceRefs.some((sourceRef) => sourceRef.startsWith('template_block:channel_canvas:project_brd:')),
    )).toBe(true);
    expect(result.defaultPinnedItem).toMatchObject({
      channelId,
      kind: 'canvas',
      label: '项目业务需求文档',
      sourceRef: `canvas:${result.defaultCanvas?.id}`,
    });
    expect(result.message.content).toContain('创建了项目频道“自营收车”');
    expect(result.auditEvent).toMatchObject({
      action: 'channel.created',
      targetId: channelId,
      targetType: 'Channel',
    });
  });
});
