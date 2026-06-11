import { describe, expect, it } from 'vitest';
import { buildChannelWorkflowDraftSave } from './channelWorkflowDrafts';
import { createInitialCognitiveOsSnapshot } from './mockApi';

describe('channel workflow drafts', () => {
  it('builds an auditable channel workflow draft from Workflow Builder state', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];

    const result = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-11T10:05:00.000Z',
      steps: ['筛选频道消息', '在表单中收集信息', '写入审批队列'],
      trigger: 'Webhook 传入',
    });

    expect(result.draft).toMatchObject({
      actorId: actor.id,
      channelId: channel.id,
      createdAt: '2026-06-11T10:05:00.000Z',
      sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
      status: 'draft',
      steps: ['筛选频道消息', '在表单中收集信息', '写入审批队列'],
      title: 'B2C 工作流程草稿',
      trigger: 'Webhook 传入',
      updatedAt: '2026-06-11T10:05:00.000Z',
    });
    expect(result.auditEvent).toMatchObject({
      action: 'channel_workflow.draft_saved',
      actor: actor.name,
      targetId: result.draft.id,
      targetType: 'ChannelWorkflowDraft',
    });
    expect(result.auditEvent.metadata?.sourceRefs).toEqual(result.draft.sourceRefs);
  });
});
