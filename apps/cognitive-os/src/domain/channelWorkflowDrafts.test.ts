import { describe, expect, it } from 'vitest';
import {
  buildChannelWorkflowDraftSave,
  buildChannelWorkflowRunRecord,
  retryChannelWorkflowRun,
} from './channelWorkflowDrafts';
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

  it('preserves configured Workflow Builder step details alongside legacy step labels', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];

    const result = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-11T10:05:00.000Z',
      stepDetails: [
        {
          config: {
            buttons: [{ label: '查看每日洞察', value: 'open_daily_digest' }],
            message: '每日洞察已生成：{{channel_name}} / {{trigger_user}}',
            variables: ['channel_name', 'trigger_user'],
          },
          id: 'step-send-message-daily-insight',
          label: '向频道发送消息',
          type: 'send_message',
        },
      ],
      steps: ['筛选频道消息', '向频道发送消息'],
      trigger: '从链接启动',
    } as Parameters<typeof buildChannelWorkflowDraftSave>[0] & {
      stepDetails: Array<{
        config: {
          buttons: Array<{ label: string; value: string }>;
          message: string;
          variables: string[];
        };
        id: string;
        label: string;
        type: string;
      }>;
    });

    expect(result.draft.stepDetails).toEqual([
      {
        config: {
          buttons: [{ label: '查看每日洞察', value: 'open_daily_digest' }],
          message: '每日洞察已生成：{{channel_name}} / {{trigger_user}}',
          variables: ['channel_name', 'trigger_user'],
        },
        id: 'step-send-message-daily-insight',
        label: '向频道发送消息',
        type: 'send_message',
      },
    ]);
    expect(result.auditEvent.metadata).toMatchObject({
      stepDetailCount: 1,
      stepTypes: ['send_message'],
    });
  });

  it('builds Slack-like activity log run entries with status, error detail, and retry metadata', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-11T10:05:00.000Z',
      steps: ['筛选频道消息', '写入审批队列', '在表单中收集信息'],
      trigger: 'Webhook 传入',
    });

    const result = buildChannelWorkflowRunRecord({
      actor,
      draft,
      existingRuns: [],
      failureReason: 'Webhook 返回 500，未能写入审批队列。',
      now: '2026-06-11T10:06:00.000Z',
      status: 'workflow_error',
    });

    expect(result.run).toMatchObject({
      actorId: actor.id,
      channelId: 'channel-sales',
      draftId: draft.id,
      failureReason: 'Webhook 返回 500，未能写入审批队列。',
      retryAvailable: true,
      retryCount: 0,
      sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${draft.id}`],
      status: 'workflow_error',
      title: 'B2C 工作流程草稿',
      trigger: 'Webhook 传入',
    });
    expect(result.run.stepResults.at(-1)).toMatchObject({
      error: 'Webhook 返回 500，未能写入审批队列。',
      status: 'workflow_error',
      step: '在表单中收集信息',
    });
    expect(result.auditEvent).toMatchObject({
      action: 'channel_workflow.run_recorded',
      targetId: result.run.id,
      targetType: 'ChannelWorkflowRun',
    });
    expect(result.auditEvent.metadata).toMatchObject({
      failureReason: 'Webhook 返回 500，未能写入审批队列。',
      status: 'workflow_error',
      stepCount: 3,
    });
  });

  it('retries a failed workflow run with audit context for the previous error', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-11T10:05:00.000Z',
      steps: ['筛选频道消息', '写入审批队列'],
      trigger: 'Webhook 传入',
    });
    const failed = buildChannelWorkflowRunRecord({
      actor,
      draft,
      existingRuns: [],
      failureReason: 'Webhook 返回 500。',
      now: '2026-06-11T10:06:00.000Z',
      status: 'workflow_error',
    }).run;

    const result = retryChannelWorkflowRun({
      actor,
      now: '2026-06-11T10:08:00.000Z',
      run: failed,
    });

    expect(result.run).toMatchObject({
      completedAt: undefined,
      failureReason: undefined,
      retryAvailable: false,
      retryCount: 1,
      sourceRefs: [
        'channel:channel-sales',
        `channel-workflow-draft:${draft.id}`,
        `channel-workflow-run:${failed.id}`,
      ],
      startedAt: '2026-06-11T10:08:00.000Z',
      status: 'in_progress',
    });
    expect(result.auditEvent).toMatchObject({
      action: 'channel_workflow.run_retried',
      targetId: failed.id,
      targetType: 'ChannelWorkflowRun',
    });
    expect(result.auditEvent.metadata).toMatchObject({
      previousFailureReason: 'Webhook 返回 500。',
      previousStatus: 'workflow_error',
      retryCount: 1,
    });
  });
});
