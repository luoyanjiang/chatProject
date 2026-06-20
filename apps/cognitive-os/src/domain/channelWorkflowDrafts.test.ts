import { describe, expect, it } from 'vitest';
import {
  buildChannelWorkflowSchedulePreviewTicks,
  buildChannelWorkflowDraftSave,
  buildChannelWorkflowExecutionDecision,
  buildChannelWorkflowRunRecord,
  buildChannelWorkflowPostActionEffects,
  buildChannelWorkflowSendMessageEffects,
  buildChannelWorkflowManagerDecision,
  buildChannelWorkflowManagerSummary,
  buildChannelWorkflowExecutionGovernanceSummary,
  buildChannelWorkflowScopeGovernanceSummary,
  buildPersonalAgentWorkflowDraftSave,
  isChannelWorkflowScheduleDue,
  retryChannelWorkflowRun,
  validatePersonalAgentWorkflowDraft,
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

  it('preserves AI generation source refs when saving a generated Workflow Builder draft', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];

    const result = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-14T09:15:00.000Z',
      sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-ui-001'],
      steps: ['筛选频道消息', '向频道发送消息'],
      title: '每日销售风险摘要',
      trigger: '按时间表',
    });

    expect(result.draft.sourceRefs).toEqual([
      'channel:channel-sales',
      'channel-member:member-sales-owner',
      'workflow-generation:model-run-ui-001',
    ]);
    expect(result.auditEvent.metadata?.sourceRefs).toEqual(result.draft.sourceRefs);
  });

  it('stores template, dry-run, manager, and version metadata for Workflow Builder drafts', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-20T11:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const firstSave = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-20T11:05:00.000Z',
      sourceRefs: ['workflow-template:daily-channel-summary'],
      stepDetails: [
        {
          config: {
            message: '每日摘要：{{channel_name}}',
            sourceRefs: ['workflow-template:daily-channel-summary'],
          },
          id: 'step-send-summary',
          label: '发送每日摘要',
          type: 'send_message',
        },
      ],
      steps: ['发送每日摘要'],
      title: '每日销售摘要',
      trigger: '按时间表',
    });

    const secondSave = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [firstSave.draft],
      now: '2026-06-20T11:10:00.000Z',
      sourceRefs: ['workflow-template:daily-channel-summary', 'workflow-template-version:v2'],
      stepDetails: [
        {
          config: {
            message: '每日摘要：{{channel_name}} / {{trigger_user}}',
            sourceRefs: ['workflow-template:daily-channel-summary'],
          },
          id: 'step-send-summary',
          label: '发送每日摘要',
          type: 'send_message',
        },
        {
          config: {
            externalAction: {
              operation: 'create_issue',
              payloadSchemaRef: 'jira-create-issue.payload.v1',
              receiptSchemaRef: 'jira-create-issue.receipt.v1',
              targetSystem: 'jira',
            },
            humanCheckpointRequired: true,
            riskLevel: 'L3',
            sourceRefs: ['workflow-template:daily-channel-summary'],
          },
          id: 'step-create-jira',
          label: '创建 Jira 草稿',
          type: 'external_action_request',
        },
      ],
      steps: ['发送每日摘要', '创建 Jira 草稿'],
      title: '每日销售摘要',
      trigger: '按时间表',
    });
    const managerSummary = buildChannelWorkflowManagerSummary({
      channelMembers: snapshot.channelMembers,
      draft: secondSave.draft,
    });

    expect(secondSave.draft.template).toEqual({
      id: 'daily-channel-summary',
      sourceRef: 'workflow-template:daily-channel-summary',
    });
    expect(secondSave.draft.testRunSummary).toMatchObject({
      dryRunStatus: 'in_progress',
      externalActionCount: 1,
      runtimeStepCount: 1,
      stepCount: 2,
      variableKeys: ['channel_name', 'trigger_user'],
    });
    expect(secondSave.draft.versionSummary).toMatchObject({
      changedFields: ['sourceRefs', 'stepDetails', 'steps'],
      previousUpdatedAt: '2026-06-20T11:05:00.000Z',
      stepDelta: 1,
      summary: '步骤 +1 · 来源 +1 · 配置已更新',
      triggerChanged: false,
    });
    expect(secondSave.auditEvent.metadata).toMatchObject({
      templateId: 'daily-channel-summary',
      testRunDryRunStatus: 'in_progress',
      versionChangedFields: ['sourceRefs', 'stepDetails', 'steps'],
      versionStepDelta: 1,
    });
    expect(managerSummary).toMatchObject({
      managerIds: expect.arrayContaining(['member-sales-owner']),
      managerLabel: expect.stringContaining('销售负责人'),
    });
  });

  it('keeps channel-scoped workflow publish requests pending until a channel admin approves', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor = snapshot.channelMembers.find((member) => member.id === 'member-cs') ?? snapshot.channelMembers[0];

    const result = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-14T09:20:00.000Z',
      scope: {
        kind: 'channel',
      },
      status: 'published',
      steps: ['筛选频道消息', '向频道发送消息'],
      title: '客户成功频道提醒',
      trigger: '消息发布',
    });

    expect(result.draft.status).toBe('draft');
    expect(result.draft.scope).toMatchObject({
      approvalRequired: true,
      channelIds: ['channel-sales'],
      kind: 'channel',
      requiredApproverRole: 'channel_admin',
      visibility: 'channel',
    });
    expect(result.draft.approval).toMatchObject({
      requestedAt: '2026-06-14T09:20:00.000Z',
      requiredApproverRole: 'channel_admin',
      status: 'pending',
    });
    expect(result.auditEvent.metadata).toMatchObject({
      publishReview: 'pending',
      requiredApproverRole: 'channel_admin',
      workflowScopeKind: 'channel',
    });
  });

  it('routes public cross-channel workflow publish requests to super admin approval', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];

    const result = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-14T09:25:00.000Z',
      scope: {
        channelIds: ['channel-sales', 'channel-review'],
        kind: 'public',
      },
      status: 'published',
      steps: ['汇总多个频道消息', '向频道发送消息'],
      title: '跨频道风险同步',
      trigger: '消息发布',
    });

    expect(result.draft.status).toBe('draft');
    expect(result.draft.scope).toMatchObject({
      approvalRequired: true,
      channelIds: ['channel-sales', 'channel-review'],
      kind: 'public',
      requiredApproverRole: 'super_admin',
      visibility: 'workspace',
    });
    expect(result.draft.approval).toMatchObject({
      requestedAt: '2026-06-14T09:25:00.000Z',
      requiredApproverRole: 'super_admin',
      status: 'pending',
    });
    expect(result.auditEvent.metadata).toMatchObject({
      publishReview: 'pending',
      requiredApproverRole: 'super_admin',
      workflowScopeKind: 'public',
    });
  });

  it('publishes personal private workflows without admin approval inside the personal channel scope', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor = snapshot.channelMembers.find((member) => member.id === 'member-cs') ?? snapshot.channelMembers[0];

    const result = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-14T09:30:00.000Z',
      scope: {
        kind: 'personal',
      },
      status: 'published',
      steps: ['整理我的待办', '向个人频道发送消息'],
      title: '我的每日提醒',
      trigger: '按时间表',
    });

    expect(result.draft.status).toBe('published');
    expect(result.draft.scope).toMatchObject({
      approvalRequired: false,
      channelIds: ['personal-channel:member-cs'],
      kind: 'personal',
      requiredApproverRole: 'self',
      visibility: 'private',
    });
    expect(result.draft.approval).toMatchObject({
      requiredApproverRole: 'self',
      status: 'not_required',
    });
    expect(result.auditEvent.metadata).toMatchObject({
      publishReview: 'not_required',
      requiredApproverRole: 'self',
      workflowScopeKind: 'personal',
    });
  });

  it('keeps personal workflow effect private while allowing explicit read-only channel scope', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const channel =
      snapshot.channels.find((item) => item.id === 'channel-personal-member-sales-owner') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-personal-sales-owner') ??
      snapshot.channelMembers[0];

    const result = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-14T09:40:00.000Z',
      scope: {
        kind: 'personal',
        readChannelIds: ['channel-sales', 'channel-sales'],
      },
      status: 'published',
      steps: ['读取 B2C 最新消息', '向个人频道发送消息'],
      title: '我的 B2C 消息摘要',
      trigger: '消息发布',
    });

    expect(result.draft.status).toBe('published');
    expect(result.draft.scope).toMatchObject({
      approvalRequired: false,
      channelIds: ['personal-channel:member-personal-sales-owner'],
      kind: 'personal',
      readChannelIds: ['channel-sales'],
      requiredApproverRole: 'self',
      visibility: 'private',
    });
    expect(result.auditEvent.metadata).toMatchObject({
      workflowReadChannelIds: ['channel-sales'],
      workflowScopeKind: 'personal',
    });
  });

  it('summarizes personal read-only workflow scope for governance review', () => {
    const summary = buildChannelWorkflowScopeGovernanceSummary({
      approval: {
        requiredApproverRole: 'self',
        status: 'not_required',
      },
      channelId: 'channel-personal-member-sales-owner',
      scope: {
        approvalRequired: false,
        channelIds: ['personal-channel:member-personal-sales-owner'],
        kind: 'personal',
        label: '个人频道内私有工作流',
        readChannelIds: ['channel-sales', 'channel-review'],
        requiredApproverRole: 'self',
        visibility: 'private',
      },
      status: 'published',
    });

    expect(summary).toEqual({
      approvalLabel: '个人私有，无需管理员审批',
      effectScopeLabel: '仅个人频道内生效',
      readScopeLabel: '可只读 2 个有访问权限的频道：channel-sales、channel-review',
      runStateLabel: '已发布，可运行',
    });
  });

  it('summarizes workflow execution permissions for governance review', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const summary = buildChannelWorkflowExecutionGovernanceSummary({
      channelMembers: snapshot.channelMembers,
      draft: {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        executionPermissions: {
          allowedActorIds: ['member-cs'],
        },
        id: 'workflow-draft-restricted-execution',
        scope: {
          approvalRequired: true,
          channelIds: ['channel-sales'],
          kind: 'channel',
          label: 'B2C业务 频道内工作流',
          readChannelIds: [],
          requiredApproverRole: 'channel_admin',
          visibility: 'channel',
        },
        status: 'published',
        stepDetails: [
          {
            config: {
              executionPermissions: {
                allowedActorIds: ['member-product'],
              },
            },
            id: 'step-send-product-only',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
      },
    });

    expect(summary).toEqual({
      stepExecutionLabel: '1 个步骤有单独执行人：向频道发送消息',
      workflowExecutionLabel: '仅 1 人可执行：客户成功',
    });
  });

  it('limits channel workflow manager actions to owners and channel admins', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const draft = {
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      scope: {
        approvalRequired: true,
        channelIds: ['channel-sales'],
        kind: 'channel' as const,
        label: 'B2C业务 频道内工作流',
        readChannelIds: [],
        requiredApproverRole: 'channel_admin' as const,
        visibility: 'channel' as const,
      },
    };
    const owner = snapshot.channelMembers.find((member) => member.id === 'member-sales-owner');
    const member = snapshot.channelMembers.find((candidate) => candidate.id === 'member-cs');

    expect(
      buildChannelWorkflowManagerDecision({
        actor: member,
        channelMembers: snapshot.channelMembers,
        draft,
      }),
    ).toMatchObject({
      allowed: false,
      reason: '只能由创建者或频道管理员管理此工作流。',
    });
    expect(
      buildChannelWorkflowManagerDecision({
        actor: owner,
        channelMembers: snapshot.channelMembers,
        draft,
      }),
    ).toMatchObject({
      allowed: true,
      reason: '创建者可以管理此工作流。',
    });
  });

  it('allows shared channel workflows to be executed by channel members by default', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const actor = snapshot.channelMembers.find((member) => member.id === 'member-cs');

    expect(
      buildChannelWorkflowExecutionDecision({
        actor,
        channelMembers: snapshot.channelMembers,
        draft: {
          actorId: 'member-sales-owner',
          channelId: 'channel-sales',
          id: 'workflow-shared-sales-digest',
          scope: {
            approvalRequired: true,
            channelIds: ['channel-sales'],
            kind: 'channel',
            label: 'B2C业务 频道内工作流',
            readChannelIds: [],
            requiredApproverRole: 'channel_admin',
            visibility: 'channel',
          },
          status: 'published',
          stepDetails: [],
        },
      }),
    ).toMatchObject({
      allowed: true,
      reason: '共享工作流未限制执行人，频道成员可以执行。',
    });
  });

  it('denies workflow execution when draft-level allowed actors exclude the current member', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const actor = snapshot.channelMembers.find((member) => member.id === 'member-cs');

    expect(
      buildChannelWorkflowExecutionDecision({
        actor,
        channelMembers: snapshot.channelMembers,
        draft: {
          actorId: 'member-sales-owner',
          channelId: 'channel-sales',
          executionPermissions: {
            allowedActorIds: ['member-sales-owner'],
          },
          id: 'workflow-restricted-sales-digest',
          status: 'published',
          stepDetails: [],
        },
      }),
    ).toMatchObject({
      allowed: false,
      reason: '此工作流只允许指定成员执行。',
      requiredActorIds: ['member-sales-owner'],
    });
  });

  it('denies workflow execution when a step-level allowed actor list excludes the current member', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const actor = snapshot.channelMembers.find((member) => member.id === 'member-cs');

    expect(
      buildChannelWorkflowExecutionDecision({
        actor,
        channelMembers: snapshot.channelMembers,
        draft: {
          actorId: 'member-sales-owner',
          channelId: 'channel-sales',
          id: 'workflow-step-restricted-sales-digest',
          status: 'published',
          stepDetails: [
            {
              config: {
                executionPermissions: {
                  allowedActorIds: ['member-sales-owner'],
                },
                message: '仅负责人可执行此步骤',
              },
              id: 'step-send-manager-only',
              label: '向频道发送消息',
              type: 'send_message',
            },
          ],
        },
      }),
    ).toMatchObject({
      allowed: false,
      deniedStepId: 'step-send-manager-only',
      reason: '步骤“向频道发送消息”只允许指定成员执行。',
      requiredActorIds: ['member-sales-owner'],
    });
  });

  it('scopes step-level execution checks to requested workflow steps', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:10:00.000Z');
    const actor = snapshot.channelMembers.find((member) => member.id === 'member-cs');

    expect(
      buildChannelWorkflowExecutionDecision({
        actor,
        channelMembers: snapshot.channelMembers,
        draft: {
          actorId: 'member-sales-owner',
          channelId: 'channel-sales',
          id: 'workflow-action-step-restricted-sales-digest',
          status: 'published',
          stepDetails: [
            {
              config: {
                executionPermissions: {
                  allowedActorIds: ['member-cs'],
                },
                form: {
                  questions: [],
                  title: '机会收集表单',
                },
              },
              id: 'step-collect-form-opportunity',
              label: '在表单中收集信息',
              type: 'collect_form',
            },
            {
              config: {
                executionPermissions: {
                  allowedActorIds: ['member-sales-owner'],
                },
                message: '仅负责人可执行此步骤',
              },
              id: 'step-send-manager-only',
              label: '向频道发送消息',
              type: 'send_message',
            },
          ],
        },
        stepIds: ['step-collect-form-opportunity'],
      }),
    ).toMatchObject({
      allowed: true,
      reason: '共享工作流未限制执行人，频道成员可以执行。',
    });
  });

  it('preserves disabled Workflow Builder drafts for manager controls', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];

    const result = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-14T09:10:00.000Z',
      status: 'disabled',
      steps: ['筛选频道消息', '向频道发送消息'],
      title: '每日销售摘要',
      trigger: '按时间表',
    });

    expect(result.draft).toMatchObject({
      status: 'disabled',
      title: '每日销售摘要',
      trigger: '按时间表',
    });
    expect(result.auditEvent.metadata).toMatchObject({
      status: 'disabled',
      trigger: '按时间表',
    });
    expect(result.auditEvent.summary).toContain('禁用 每日销售摘要');
  });

  it('preserves a scheduled Workflow Builder trigger as executable schedule config', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T09:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];

    const result = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-12T09:05:00.000Z',
      schedule: {
        daysOfWeek: [5],
        endAt: '2026-06-14T11:10:00.000Z',
        frequency: 'monthly',
        holidayCalendar: 'cn_fixed_holidays',
        holidayCalendarSourceRef: 'external-calendar:company-cn',
        interval: 1,
        occurrenceCount: 3,
        skipDates: ['2026-07-03'],
        startAt: '2026-06-05T11:10:00.000Z',
        timezone: 'Asia/Shanghai',
        weekOfMonth: 1,
      },
      status: 'published',
      steps: ['筛选频道消息', '写入审批队列'],
      trigger: '按时间表',
    });

    expect(result.draft.schedule).toMatchObject({
      daysOfWeek: [5],
      endAt: '2026-06-14T11:10:00.000Z',
      frequency: 'monthly',
      holidayCalendar: 'cn_fixed_holidays',
      holidayCalendarSourceRef: 'external-calendar:company-cn',
      interval: 1,
      occurrenceCount: 3,
      skipDates: ['2026-07-03'],
      startAt: '2026-06-05T11:10:00.000Z',
      timezone: 'Asia/Shanghai',
      weekOfMonth: 1,
    });
    expect(result.auditEvent.metadata).toMatchObject({
      scheduleEndAt: '2026-06-14T11:10:00.000Z',
      scheduleFrequency: 'monthly',
      scheduleHolidayCalendar: 'cn_fixed_holidays',
      scheduleHolidayCalendarSourceRef: 'external-calendar:company-cn',
      scheduleOccurrenceCount: 3,
      scheduleSkipDates: ['2026-07-03'],
      scheduleStartAt: '2026-06-05T11:10:00.000Z',
      scheduleTimezone: 'Asia/Shanghai',
      scheduleWeekOfMonth: 1,
      trigger: '按时间表',
    });
  });

  it('preserves a cron scheduled Workflow Builder trigger as executable schedule config', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T09:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];

    const result = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-12T09:05:00.000Z',
      schedule: {
        cronExpression: '10 11 * * 1-5',
        frequency: 'cron',
        interval: 1,
        startAt: '2026-06-12T11:10:00.000Z',
        timezone: 'Asia/Shanghai',
      },
      status: 'published',
      steps: ['筛选频道消息', '写入审批队列'],
      trigger: '按时间表',
    });

    expect(result.draft.schedule).toMatchObject({
      cronExpression: '10 11 * * 1-5',
      frequency: 'cron',
      interval: 1,
      startAt: '2026-06-12T11:10:00.000Z',
      timezone: 'Asia/Shanghai',
    });
    expect(result.auditEvent.metadata).toMatchObject({
      scheduleCronExpression: '10 11 * * 1-5',
      scheduleFrequency: 'cron',
      scheduleStartAt: '2026-06-12T11:10:00.000Z',
      scheduleTimezone: 'Asia/Shanghai',
      trigger: '按时间表',
    });
  });

  it('matches scheduled Workflow Builder ticks only when the saved rule is due', () => {
    const schedule = {
      frequency: 'daily' as const,
      interval: 1,
      startAt: '2026-06-12T11:10:00.000Z',
      timezone: 'Asia/Shanghai',
    };

    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-12T11:09:00.000Z')).toBe(false);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-12T11:10:00.000Z')).toBe(true);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-13T11:10:00.000Z')).toBe(true);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-13T12:10:00.000Z')).toBe(false);
  });

  it('stops repeating scheduled Workflow Builder ticks at occurrence count and end time', () => {
    const occurrenceLimitedSchedule = {
      frequency: 'daily' as const,
      interval: 1,
      occurrenceCount: 2,
      startAt: '2026-06-12T11:10:00.000Z',
      timezone: 'Asia/Shanghai',
    };
    const endLimitedSchedule = {
      endAt: '2026-06-13T11:10:00.000Z',
      frequency: 'daily' as const,
      interval: 1,
      occurrenceCount: 5,
      startAt: '2026-06-12T11:10:00.000Z',
      timezone: 'Asia/Shanghai',
    };

    expect(isChannelWorkflowScheduleDue(occurrenceLimitedSchedule, '2026-06-12T11:10:00.000Z')).toBe(true);
    expect(isChannelWorkflowScheduleDue(occurrenceLimitedSchedule, '2026-06-13T11:10:00.000Z')).toBe(true);
    expect(isChannelWorkflowScheduleDue(occurrenceLimitedSchedule, '2026-06-14T11:10:00.000Z')).toBe(false);
    expect(isChannelWorkflowScheduleDue(endLimitedSchedule, '2026-06-13T11:10:00.000Z')).toBe(true);
    expect(isChannelWorkflowScheduleDue(endLimitedSchedule, '2026-06-14T11:10:00.000Z')).toBe(false);
  });

  it('skips scheduled Workflow Builder ticks on configured exception dates', () => {
    const schedule = {
      frequency: 'daily' as const,
      interval: 1,
      skipDates: ['2026-06-13'],
      startAt: '2026-06-12T11:10:00.000Z',
      timezone: 'Asia/Shanghai',
    };

    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-12T11:10:00.000Z')).toBe(true);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-13T11:10:00.000Z')).toBe(false);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-14T11:10:00.000Z')).toBe(true);
  });

  it('skips scheduled Workflow Builder ticks on configured holiday rule sets', () => {
    const schedule = {
      frequency: 'daily' as const,
      holidayCalendar: 'cn_fixed_holidays' as const,
      interval: 1,
      startAt: '2026-09-30T11:10:00.000Z',
      timezone: 'Asia/Shanghai',
    };

    expect(isChannelWorkflowScheduleDue(schedule, '2026-09-30T11:10:00.000Z')).toBe(true);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-10-01T11:10:00.000Z')).toBe(false);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-10-02T11:10:00.000Z')).toBe(true);
  });

  it('skips scheduled Workflow Builder ticks on scheduler-supplied external holiday calendar dates', () => {
    const schedule = {
      frequency: 'daily' as const,
      holidayCalendarSourceRef: 'external-calendar:company-cn',
      interval: 1,
      startAt: '2026-06-12T11:10:00.000Z',
      timezone: 'Asia/Shanghai',
    };

    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-12T11:10:00.000Z')).toBe(true);
    expect(
      isChannelWorkflowScheduleDue(schedule, '2026-06-12T11:10:00.000Z', {
        holidayCalendarDates: {
          'external-calendar:company-cn': ['2026-06-12', 'invalid-date'],
        },
      }),
    ).toBe(false);
    expect(
      isChannelWorkflowScheduleDue(schedule, '2026-06-13T11:10:00.000Z', {
        holidayCalendarDates: {
          'external-calendar:company-cn': ['2026-06-12'],
        },
      }),
    ).toBe(true);
  });

  it('previews upcoming scheduled Workflow Builder ticks with skip and holiday gates', () => {
    const schedule = {
      frequency: 'daily' as const,
      holidayCalendarSourceRef: 'external-calendar:company-cn',
      interval: 1,
      skipDates: ['2026-06-13'],
      startAt: '2026-06-12T11:10:00.000Z',
      timezone: 'Asia/Shanghai',
    };

    expect(
      buildChannelWorkflowSchedulePreviewTicks(schedule, {
        holidayCalendarDates: {
          'external-calendar:company-cn': ['2026-06-14'],
        },
        limit: 3,
      }),
    ).toEqual([
      '2026-06-12T11:10:00.000Z',
      '2026-06-15T11:10:00.000Z',
      '2026-06-16T11:10:00.000Z',
    ]);
  });

  it('matches cron scheduled Workflow Builder ticks by expression fields', () => {
    const schedule = {
      cronExpression: '10 11 * * 1-5',
      frequency: 'cron' as const,
      interval: 1,
      startAt: '2026-06-12T11:10:00.000Z',
      timezone: 'Asia/Shanghai',
    };

    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-15T11:10:00.000Z')).toBe(true);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-15T11:11:00.000Z')).toBe(false);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-20T11:10:00.000Z')).toBe(false);
  });

  it('matches hourly scheduled Workflow Builder ticks by interval and minute', () => {
    const schedule = {
      frequency: 'hourly' as const,
      interval: 2,
      startAt: '2026-06-12T10:15:00.000Z',
      timezone: 'Asia/Shanghai',
    };

    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-12T10:15:00.000Z')).toBe(true);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-12T11:15:00.000Z')).toBe(false);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-12T12:15:00.000Z')).toBe(true);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-12T12:20:00.000Z')).toBe(false);
  });

  it('matches monthly scheduled Workflow Builder ticks by month interval, day and time', () => {
    const schedule = {
      frequency: 'monthly' as const,
      interval: 2,
      startAt: '2026-06-12T11:10:00.000Z',
      timezone: 'Asia/Shanghai',
    };

    expect(isChannelWorkflowScheduleDue(schedule, '2026-07-12T11:10:00.000Z')).toBe(false);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-08-12T11:10:00.000Z')).toBe(true);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-08-13T11:10:00.000Z')).toBe(false);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-08-12T12:10:00.000Z')).toBe(false);
  });

  it('matches monthly scheduled Workflow Builder ticks by selected weekday and week number', () => {
    const schedule = {
      daysOfWeek: [5],
      frequency: 'monthly' as const,
      interval: 1,
      startAt: '2026-06-05T11:10:00.000Z',
      timezone: 'Asia/Shanghai',
      weekOfMonth: 1,
    };

    expect(isChannelWorkflowScheduleDue(schedule, '2026-06-05T11:10:00.000Z')).toBe(true);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-07-03T11:10:00.000Z')).toBe(true);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-07-10T11:10:00.000Z')).toBe(false);
    expect(isChannelWorkflowScheduleDue(schedule, '2026-07-03T12:10:00.000Z')).toBe(false);
  });

  it('matches yearly scheduled Workflow Builder ticks by month, day, time and interval', () => {
    const schedule = {
      frequency: 'yearly' as const,
      interval: 1,
      startAt: '2026-06-12T11:10:00.000Z',
      timezone: 'Asia/Shanghai',
    };

    expect(isChannelWorkflowScheduleDue(schedule, '2027-06-12T11:10:00.000Z')).toBe(true);
    expect(isChannelWorkflowScheduleDue(schedule, '2027-06-13T11:10:00.000Z')).toBe(false);
    expect(isChannelWorkflowScheduleDue(schedule, '2027-06-12T12:10:00.000Z')).toBe(false);
  });

  it('marks a Workflow Builder draft as published through publish review without leaving the draft boundary', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];

    const result = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-11T10:05:00.000Z',
      status: 'published',
      steps: ['筛选频道消息', '向频道发送消息'],
      trigger: '从链接启动',
    });

    expect(result.draft).toMatchObject({
      actorId: actor.id,
      channelId: channel.id,
      sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
      status: 'published',
      steps: ['筛选频道消息', '向频道发送消息'],
      trigger: '从链接启动',
    });
    expect(result.draft.approval).toMatchObject({
      decidedBy: actor.id,
      requiredApproverRole: 'channel_admin',
      status: 'approved',
    });
    expect(result.auditEvent).toMatchObject({
      action: 'channel_workflow.draft_saved',
      targetId: result.draft.id,
      targetType: 'ChannelWorkflowDraft',
    });
    expect(result.auditEvent.metadata).toMatchObject({
      publishReview: 'approved',
      requiredApproverRole: 'channel_admin',
      sourceRefs: result.draft.sourceRefs,
      status: 'published',
      workflowScopeKind: 'channel',
    });
  });

  it('records execution permission constraints in Workflow Builder draft audit metadata', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];

    const result = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      executionPermissions: {
        allowedActorIds: ['member-cs'],
      },
      now: '2026-06-14T10:05:00.000Z',
      status: 'published',
      stepDetails: [
        {
          config: {
            executionPermissions: {
              allowedActorIds: ['member-product'],
            },
            message: '仅产品经理可执行此步骤',
          },
          id: 'step-send-product-only',
          label: '向频道发送消息',
          type: 'send_message',
        },
      ],
      steps: ['向频道发送消息'],
      title: '执行权限审计',
      trigger: '从链接启动',
    });

    expect(result.auditEvent.metadata).toMatchObject({
      workflowExecutionActorIds: ['member-cs'],
      workflowExecutionRestricted: true,
      workflowStepExecutionActorIds: ['member-product'],
      workflowStepExecutionRestrictedCount: 1,
      workflowStepExecutionRestrictedStepIds: ['step-send-product-only'],
    });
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

  it('interpolates workflow run input variables into send-message step templates', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-13T15:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-13T15:05:00.000Z',
      stepDetails: [
        {
          config: {
            message: '来源 {{webhook.source}} 优先级 {{trigger.priority}} 消息 {{event.message_id}}',
            sourceRefs: ['channel:channel-sales', 'workflow-template:webhook-variable-message'],
            variables: ['webhook.source', 'trigger.priority', 'event.message_id'],
          },
          id: 'step-send-webhook-variable-message',
          label: '向频道发送消息',
          type: 'send_message',
        },
      ],
      steps: ['接收外部 Webhook', '向频道发送消息'],
      trigger: 'Webhook 传入',
    } as Parameters<typeof buildChannelWorkflowDraftSave>[0] & {
      stepDetails: Array<{
        config: {
          message: string;
          sourceRefs: string[];
          variables: string[];
        };
        id: string;
        label: string;
        type: string;
      }>;
    });
    const { run, auditEvent } = buildChannelWorkflowRunRecord({
      actor,
      draft,
      existingRuns: [],
      inputVariables: {
        'event.message_id': 'message-price-gap',
        'trigger.priority': 'P0',
        'webhook.source': 'crm',
      },
      now: '2026-06-13T15:06:00.000Z',
      status: 'complete',
    });

    const effects = buildChannelWorkflowSendMessageEffects({
      actor,
      channel,
      draft,
      run,
    });

    expect(run.inputVariables).toEqual({
      'event.message_id': 'message-price-gap',
      'trigger.priority': 'P0',
      'webhook.source': 'crm',
    });
    expect(effects[0]).toMatchObject({
      content: '来源 crm 优先级 P0 消息 message-price-gap',
      stepId: 'step-send-webhook-variable-message',
    });
    expect(auditEvent.metadata).toMatchObject({
      inputVariableRefs: ['event.message_id', 'trigger.priority', 'webhook.source'],
    });
  });

  it('preserves per-step trigger, validation, and post-action lifecycle config', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T09:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];

    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-15T09:05:00.000Z',
      stepDetails: [
        {
          config: {
            postActions: [
              {
                id: 'post-action-send-summary',
                label: '发送执行摘要',
                message: '高优先级线索：{{lead.title}}',
                type: 'send_message',
                variables: ['lead.title'],
              },
              {
                id: 'post-action-run-review',
                inputVariables: {
                  'parent.workflow_run_id': '{{workflow.run_id}}',
                },
                label: '调用复核工作流',
                targetWorkflowDraftId: 'workflow-draft-review',
                type: 'run_workflow',
              },
            ],
            triggerConditions: [
              {
                operator: 'equals',
                value: 'P0',
                variableRef: 'trigger.priority',
              },
            ],
            validationRules: [
              {
                id: 'validation-lead-title-required',
                label: '线索标题必填',
                message: '线索标题不能为空。',
                type: 'required_variable',
                variableRef: 'lead.title',
              },
            ],
          },
          id: 'step-qualify-lead',
          label: '确认线索',
          type: 'update_list_item',
        },
      ],
      steps: ['确认线索'],
      trigger: 'Webhook 传入',
    });

    expect(draft.stepDetails?.[0].config).toMatchObject({
      postActions: [
        {
          id: 'post-action-send-summary',
          label: '发送执行摘要',
          message: '高优先级线索：{{lead.title}}',
          type: 'send_message',
          variables: ['lead.title'],
        },
        {
          id: 'post-action-run-review',
          inputVariables: {
            'parent.workflow_run_id': '{{workflow.run_id}}',
          },
          label: '调用复核工作流',
          targetWorkflowDraftId: 'workflow-draft-review',
          type: 'run_workflow',
        },
      ],
      triggerConditions: [
        {
          operator: 'equals',
          value: 'P0',
          variableRef: 'trigger.priority',
        },
      ],
      validationRules: [
        {
          id: 'validation-lead-title-required',
          label: '线索标题必填',
          message: '线索标题不能为空。',
          type: 'required_variable',
          variableRef: 'lead.title',
        },
      ],
    });
  });

  it('preserves per-step jump routing config', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T11:20:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const stepDetails: NonNullable<Parameters<typeof buildChannelWorkflowDraftSave>[0]['stepDetails']> = [
      {
        config: {
          jumpRules: [
            {
              condition: {
                operator: 'equals',
                value: 'P0',
                variableRef: 'trigger.priority',
              },
              id: 'jump-high-priority-approval',
              label: '高优先级跳转审批',
              maxJumpCount: 2,
              targetResolution: 'pending',
              targetStepLabel: '请求负责人审批',
            },
          ],
          permissionScope: ['channel:channel-sales'],
          sourceRefs: ['channel:channel-sales', 'workflow-variable:trigger.priority'],
        },
        id: 'step-route-lead',
        label: '判断线索路径',
        type: 'update_list_item',
      },
    ];

    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-15T11:21:00.000Z',
      stepDetails,
      steps: ['筛选频道消息', '判断线索路径', '记录普通线索', '请求负责人审批', '发送摘要'],
      trigger: 'Webhook 传入',
    });

    expect(draft.stepDetails?.[0].config.jumpRules).toEqual([
      {
        condition: {
          operator: 'equals',
          value: 'P0',
          variableRef: 'trigger.priority',
        },
        id: 'jump-high-priority-approval',
        label: '高优先级跳转审批',
        maxJumpCount: 2,
        targetResolution: 'pending',
        targetStepLabel: '请求负责人审批',
      },
    ]);
    expect(draft.stepDetails?.[0].config.sourceRefs).toEqual([
      'channel:channel-sales',
      'workflow-variable:trigger.priority',
    ]);
    expect(draft.stepDetails?.[0].config.permissionScope).toEqual(['channel:channel-sales']);
  });

  it('jumps to a configured later step and skips intermediate steps during execution', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T11:25:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const stepDetails: NonNullable<Parameters<typeof buildChannelWorkflowDraftSave>[0]['stepDetails']> = [
      {
        config: {
          jumpRules: [
            {
              condition: {
                operator: 'equals',
                value: 'P0',
                variableRef: 'trigger.priority',
              },
              id: 'jump-high-priority-approval',
              label: '高优先级跳转审批',
              targetStepLabel: '请求负责人审批',
            },
          ],
        },
        id: 'step-route-lead',
        label: '判断线索路径',
        type: 'update_list_item',
      },
    ];
    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-15T11:26:00.000Z',
      stepDetails,
      steps: ['筛选频道消息', '判断线索路径', '记录普通线索', '请求负责人审批', '发送摘要'],
      trigger: 'Webhook 传入',
    });

    const result = buildChannelWorkflowRunRecord({
      actor,
      draft,
      existingRuns: [],
      inputVariables: {
        'trigger.priority': 'P0',
      },
      now: '2026-06-15T11:27:00.000Z',
      status: 'complete',
    });

    expect(result.run.stepResults).toEqual([
      expect.objectContaining({ status: 'complete', step: '筛选频道消息' }),
      expect.objectContaining({ status: 'complete', step: '判断线索路径' }),
      expect.objectContaining({ status: 'skipped', step: '记录普通线索' }),
      expect.objectContaining({ status: 'complete', step: '请求负责人审批' }),
      expect.objectContaining({ status: 'complete', step: '发送摘要' }),
    ]);
    expect(result.auditEvent.metadata).toMatchObject({
      stepJumpDecisions: [
        {
          matched: true,
          ruleId: 'jump-high-priority-approval',
          skippedStepLabels: ['记录普通线索'],
          sourceStepLabel: '判断线索路径',
          targetStepLabel: '请求负责人审批',
          variableRef: 'trigger.priority',
        },
      ],
    });
  });

  it('supports a bounded backward jump and continues after the jump limit is reached', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T11:40:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const stepDetails: NonNullable<Parameters<typeof buildChannelWorkflowDraftSave>[0]['stepDetails']> = [
      {
        config: {
          jumpRules: [
            {
              condition: {
                operator: 'equals',
                value: 'needs-review',
                variableRef: 'review.status',
              },
              id: 'jump-review-back-to-fill',
              label: '返工补充字段',
              targetStepLabel: '补充字段',
            },
          ],
        },
        id: 'step-review-fields',
        label: '复核字段',
        type: 'condition_branch',
      },
    ];
    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-15T11:41:00.000Z',
      stepDetails,
      steps: ['接收线索', '补充字段', '复核字段', '发送摘要'],
      trigger: 'Webhook 传入',
    });

    const result = buildChannelWorkflowRunRecord({
      actor,
      draft,
      existingRuns: [],
      inputVariables: {
        'review.status': 'needs-review',
      },
      now: '2026-06-15T11:42:00.000Z',
      status: 'complete',
    });

    expect(result.run.status).toBe('complete');
    expect(result.run.stepResults).toEqual([
      expect.objectContaining({ status: 'complete', step: '接收线索' }),
      expect.objectContaining({ status: 'complete', step: '补充字段' }),
      expect.objectContaining({ status: 'complete', step: '复核字段' }),
      expect.objectContaining({ status: 'complete', step: '发送摘要' }),
    ]);
    expect(result.auditEvent.metadata).toMatchObject({
      stepJumpDecisions: [
        {
          direction: 'backward',
          jumpCount: 1,
          maxJumpCount: 1,
          ruleId: 'jump-review-back-to-fill',
          sourceStepLabel: '复核字段',
          targetStepLabel: '补充字段',
          variableRef: 'review.status',
        },
        {
          blockedByMaxJumpCount: true,
          direction: 'backward',
          jumpCount: 1,
          maxJumpCount: 1,
          ruleId: 'jump-review-back-to-fill',
          sourceStepLabel: '复核字段',
          targetStepLabel: '补充字段',
          variableRef: 'review.status',
        },
      ],
    });
  });

  it('preserves conditional post-action field rewrite config', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T09:08:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const stepDetails: NonNullable<Parameters<typeof buildChannelWorkflowDraftSave>[0]['stepDetails']> = [
      {
        config: {
          postActions: [
            {
              conditions: [
                {
                  operator: 'equals',
                  value: 'P0',
                  variableRef: 'trigger.priority',
                },
              ],
              id: 'post-action-rewrite-form-owner',
              label: '改写负责人字段',
              targetVariableRef: 'form:question-opportunity-owner',
              type: 'rewrite_variable',
              value: '已复核：{{form:question-opportunity-owner}}',
            },
          ],
        },
        id: 'step-review-form-owner',
        label: '复核表单负责人',
        type: 'update_list_item',
      },
    ];

    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-15T09:09:00.000Z',
      stepDetails,
      steps: ['复核表单负责人'],
      trigger: '从链接启动',
    });

    expect(draft.stepDetails?.[0].config.postActions).toEqual([
      {
        conditions: [
          {
            operator: 'equals',
            value: 'P0',
            variableRef: 'trigger.priority',
          },
        ],
        id: 'post-action-rewrite-form-owner',
        label: '改写负责人字段',
        targetVariableRef: 'form:question-opportunity-owner',
        type: 'rewrite_variable',
        value: '已复核：{{form:question-opportunity-owner}}',
      },
    ]);
  });

  it('applies conditional post-action field rewrites before later post actions', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T09:10:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const stepDetails: NonNullable<Parameters<typeof buildChannelWorkflowDraftSave>[0]['stepDetails']> = [
      {
        config: {
          postActions: [
            {
              conditions: [
                {
                  operator: 'equals',
                  value: 'P0',
                  variableRef: 'trigger.priority',
                },
              ],
              id: 'post-action-rewrite-form-owner',
              label: '改写负责人字段',
              targetVariableRef: 'form:question-opportunity-owner',
              type: 'rewrite_variable',
              value: '已复核：{{form:question-opportunity-owner}}',
            },
            {
              conditions: [
                {
                  operator: 'contains',
                  value: '已复核',
                  variableRef: 'form:question-opportunity-owner',
                },
              ],
              id: 'post-action-send-rewritten-owner',
              label: '发送改写后的负责人',
              message: '负责人字段：{{form:question-opportunity-owner}}',
              type: 'send_message',
            },
            {
              id: 'post-action-run-owner-handoff',
              inputVariables: {
                'handoff.owner': '{{form:question-opportunity-owner}}',
              },
              label: '调用负责人交接工作流',
              targetWorkflowDraftId: 'workflow-draft-owner-handoff',
              type: 'run_workflow',
            },
          ],
        },
        id: 'step-review-form-owner',
        label: '复核表单负责人',
        type: 'update_list_item',
      },
    ];
    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-15T09:11:00.000Z',
      stepDetails,
      steps: ['复核表单负责人'],
      trigger: '从链接启动',
    });
    const { run } = buildChannelWorkflowRunRecord({
      actor,
      draft,
      existingRuns: [],
      inputVariables: {
        'form:question-opportunity-owner': '预算委员会 ROI 证明链路',
        'trigger.priority': 'P0',
      },
      now: '2026-06-15T09:12:00.000Z',
      status: 'complete',
    });

    const effects = buildChannelWorkflowPostActionEffects({
      actor,
      channel,
      draft,
      run,
    });

    expect(effects).toMatchObject({
      rewriteEffects: [
        {
          actionId: 'post-action-rewrite-form-owner',
          actionLabel: '改写负责人字段',
          previousValue: '预算委员会 ROI 证明链路',
          stepId: 'step-review-form-owner',
          targetVariableRef: 'form:question-opportunity-owner',
          value: '已复核：预算委员会 ROI 证明链路',
        },
      ],
    });
    expect(effects.messageEffects).toEqual([
      expect.objectContaining({
        actionId: 'post-action-send-rewritten-owner',
        content: '负责人字段：已复核：预算委员会 ROI 证明链路',
      }),
    ]);
    expect(effects.runEffects).toEqual([
      expect.objectContaining({
        actionId: 'post-action-run-owner-handoff',
        inputVariables: {
          'handoff.owner': '已复核：预算委员会 ROI 证明链路',
        },
        targetWorkflowDraftId: 'workflow-draft-owner-handoff',
      }),
    ]);
  });

  it('skips steps when their trigger conditions do not match run input variables', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T09:10:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-15T09:15:00.000Z',
      stepDetails: [
        {
          config: {
            triggerConditions: [
              {
                operator: 'equals',
                value: 'P0',
                variableRef: 'trigger.priority',
              },
            ],
          },
          id: 'step-p0-only',
          label: '发送高优先级提醒',
          type: 'send_message',
        },
      ],
      steps: ['筛选频道消息', '发送高优先级提醒', '记录普通线索'],
      trigger: 'Webhook 传入',
    });

    const result = buildChannelWorkflowRunRecord({
      actor,
      draft,
      existingRuns: [],
      inputVariables: {
        'trigger.priority': 'P2',
      },
      now: '2026-06-15T09:16:00.000Z',
      status: 'complete',
    });

    expect(result.run).toMatchObject({
      status: 'complete',
      stepResults: [
        expect.objectContaining({ status: 'complete', step: '筛选频道消息' }),
        expect.objectContaining({ status: 'skipped', step: '发送高优先级提醒' }),
        expect.objectContaining({ status: 'complete', step: '记录普通线索' }),
      ],
    });
    expect(result.auditEvent.metadata).toMatchObject({
      stepTriggerDecisions: [
        {
          matched: false,
          stepId: 'step-p0-only',
          stepLabel: '发送高优先级提醒',
          variableRefs: ['trigger.priority'],
        },
      ],
    });
  });

  it('blocks workflow runs when per-step validation rules fail during execution', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T09:20:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-15T09:25:00.000Z',
      stepDetails: [
        {
          config: {
            validationRules: [
              {
                id: 'validation-lead-title-required',
                label: '线索标题必填',
                message: '线索标题不能为空。',
                type: 'required_variable',
                variableRef: 'lead.title',
              },
            ],
          },
          id: 'step-validate-lead',
          label: '校验线索字段',
          type: 'update_list_item',
        },
      ],
      steps: ['校验线索字段', '向频道发送消息'],
      trigger: 'Webhook 传入',
    });

    const result = buildChannelWorkflowRunRecord({
      actor,
      draft,
      existingRuns: [],
      inputVariables: {
        'trigger.priority': 'P0',
      },
      now: '2026-06-15T09:26:00.000Z',
      status: 'complete',
    });

    expect(result.run).toMatchObject({
      completedAt: undefined,
      failureReason: '线索标题不能为空。',
      retryAvailable: true,
      status: 'workflow_error',
      stepResults: [
        expect.objectContaining({
          error: '线索标题不能为空。',
          status: 'blocked',
          step: '校验线索字段',
        }),
        expect.objectContaining({ status: 'pending', step: '向频道发送消息' }),
      ],
    });
    expect(result.auditEvent.metadata).toMatchObject({
      validationFailures: [
        {
          message: '线索标题不能为空。',
          ruleId: 'validation-lead-title-required',
          stepId: 'step-validate-lead',
          variableRef: 'lead.title',
        },
      ],
    });
  });

  it('preserves workflow agent orchestration step details with context, checkpoint and output route config', () => {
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
            contextScope: {
              channelId: channel.id,
              messageIds: ['message-price-gap'],
              permissionScope: [`channel:${channel.id}`],
              sourceRefs: [`channel:${channel.id}`, 'channel-message:message-price-gap'],
              topicRefs: ['topic-price-gap'],
            },
            humanCheckpointRequired: false,
            permissionScope: [`channel:${channel.id}`],
            riskLevel: 'L1',
            sourceRefs: [`channel:${channel.id}`],
          },
          id: 'step-context-price-gap',
          label: '选择价格异议上下文',
          type: 'context_injector',
        },
        {
          config: {
            agent: {
              agentId: 'agent-market-analyst',
              agentVersion: 'v2',
              allowedActions: ['summarize', 'draft_opportunity'],
              blockedActions: ['submit_to_ontocore'],
              contextRefs: ['workflow-context:step-context-price-gap'],
              outputSchemaRef: 'workflow-agent-output.v1',
              promptTemplate: '基于 {{form:customer_segment}} 总结价格异议。',
              purpose: '形成价格异议证据摘要',
              source: 'internal',
            },
            humanCheckpointRequired: true,
            permissionScope: [`channel:${channel.id}`],
            riskLevel: 'L3',
            sourceRefs: [`channel:${channel.id}`, 'workflow-context:step-context-price-gap'],
          },
          id: 'step-agent-market-analysis',
          label: '调用市场分析 Agent',
          type: 'agent_caller',
        },
        {
          config: {
            checkpoint: {
              checkpointReason: '确认是否把 Agent 输出写入频道与机会草稿。',
              decisionOptions: ['approved', 'needs_changes', 'rejected'],
              requiredReviewerRole: 'channel_admin',
            },
            humanCheckpointRequired: true,
            permissionScope: [`channel:${channel.id}`],
            riskLevel: 'L3',
            sourceRefs: [`channel:${channel.id}`, 'agent-run:workflow-agent-1'],
          },
          id: 'step-human-review',
          label: '人工确认 Agent 输出',
          type: 'human_checkpoint',
        },
        {
          config: {
            humanCheckpointRequired: true,
            permissionScope: [`channel:${channel.id}`],
            riskLevel: 'L3',
            routes: [
              {
                id: 'route-channel-message',
                idempotencyKey: 'route:message:price-gap',
                payloadRef: 'agent-output:workflow-agent-1:summary',
                requiresCheckpoint: true,
                target: 'message',
              },
            ],
            sourceRefs: [`channel:${channel.id}`, 'agent-run:workflow-agent-1'],
          },
          id: 'step-route-output',
          label: '路由 Agent 输出',
          type: 'output_router',
        },
      ],
      steps: ['选择价格异议上下文', '调用市场分析 Agent', '人工确认 Agent 输出', '路由 Agent 输出'],
      trigger: '从链接启动',
    } as Parameters<typeof buildChannelWorkflowDraftSave>[0] & { stepDetails: Array<Record<string, unknown>> });

    expect(result.draft.stepDetails).toEqual([
      {
        config: {
          contextScope: {
            channelId: channel.id,
            messageIds: ['message-price-gap'],
            permissionScope: [`channel:${channel.id}`],
            sourceRefs: [`channel:${channel.id}`, 'channel-message:message-price-gap'],
            topicRefs: ['topic-price-gap'],
          },
          humanCheckpointRequired: false,
          permissionScope: [`channel:${channel.id}`],
          riskLevel: 'L1',
          sourceRefs: [`channel:${channel.id}`],
        },
        id: 'step-context-price-gap',
        label: '选择价格异议上下文',
        type: 'context_injector',
      },
      {
        config: {
          agent: {
            agentId: 'agent-market-analyst',
            agentVersion: 'v2',
            allowedActions: ['summarize', 'draft_opportunity'],
            blockedActions: ['submit_to_ontocore'],
            contextRefs: ['workflow-context:step-context-price-gap'],
            outputSchemaRef: 'workflow-agent-output.v1',
            promptTemplate: '基于 {{form:customer_segment}} 总结价格异议。',
            purpose: '形成价格异议证据摘要',
            source: 'internal',
          },
          humanCheckpointRequired: true,
          permissionScope: [`channel:${channel.id}`],
          riskLevel: 'L3',
          sourceRefs: [`channel:${channel.id}`, 'workflow-context:step-context-price-gap'],
        },
        id: 'step-agent-market-analysis',
        label: '调用市场分析 Agent',
        type: 'agent_caller',
      },
      {
        config: {
          checkpoint: {
            checkpointReason: '确认是否把 Agent 输出写入频道与机会草稿。',
            decisionOptions: ['approved', 'needs_changes', 'rejected'],
            requiredReviewerRole: 'channel_admin',
          },
          humanCheckpointRequired: true,
          permissionScope: [`channel:${channel.id}`],
          riskLevel: 'L3',
          sourceRefs: [`channel:${channel.id}`, 'agent-run:workflow-agent-1'],
        },
        id: 'step-human-review',
        label: '人工确认 Agent 输出',
        type: 'human_checkpoint',
      },
      {
        config: {
          humanCheckpointRequired: true,
          permissionScope: [`channel:${channel.id}`],
          riskLevel: 'L3',
          routes: [
            {
              id: 'route-channel-message',
              idempotencyKey: 'route:message:price-gap',
              payloadRef: 'agent-output:workflow-agent-1:summary',
              requiresCheckpoint: true,
              target: 'message',
            },
          ],
          sourceRefs: [`channel:${channel.id}`, 'agent-run:workflow-agent-1'],
        },
        id: 'step-route-output',
        label: '路由 Agent 输出',
        type: 'output_router',
      },
    ]);
    expect(result.auditEvent.metadata).toMatchObject({
      stepDetailCount: 4,
      stepTypes: ['context_injector', 'agent_caller', 'human_checkpoint', 'output_router'],
    });
  });

  it('sanitizes workflow agent configs and requires checkpoints for high-risk or external output nodes', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];

    const result = buildChannelWorkflowDraftSave(({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-11T10:05:00.000Z',
      stepDetails: [
        {
          config: {
            humanCheckpointRequired: false,
            permissionScope: [' ', `channel:${channel.id}`, `channel:${channel.id}`],
            riskLevel: 'not-a-risk',
            routes: [
              {
                id: 'route-action-request',
                idempotencyKey: 'route:action:price-gap',
                payloadRef: 'agent-output:workflow-agent-1:action',
                requiresCheckpoint: false,
                target: 'action_request',
              },
              {
                id: '',
                payloadRef: 'missing-target',
                target: 'not-supported',
              },
            ],
            sourceRefs: [`channel:${channel.id}`, '', `channel:${channel.id}`],
          },
          id: 'step-route-external-output',
          label: '提交外部动作意图',
          type: 'output_router',
        },
      ],
      steps: ['提交外部动作意图'],
      trigger: 'Webhook 传入',
    } as unknown) as Parameters<typeof buildChannelWorkflowDraftSave>[0]);

    expect(result.draft.stepDetails).toEqual([
      {
        config: {
          humanCheckpointRequired: true,
          permissionScope: [`channel:${channel.id}`],
          riskLevel: 'L1',
          routes: [
            {
              id: 'route-action-request',
              idempotencyKey: 'route:action:price-gap',
              payloadRef: 'agent-output:workflow-agent-1:action',
              requiresCheckpoint: true,
              target: 'action_request',
            },
          ],
          sourceRefs: [`channel:${channel.id}`],
        },
        id: 'step-route-external-output',
        label: '提交外部动作意图',
        type: 'output_router',
      },
    ]);
  });

  it('stores personal agent workflow drafts without publishing production agents', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];

    const result = buildPersonalAgentWorkflowDraftSave({
      actor,
      channel,
      contextScope: {
        channelId: channel.id,
        permissionScope: [`channel:${channel.id}`],
        sourceRefs: [`channel:${channel.id}`, 'channel-message:message-sales-1'],
        topicRefs: ['topic-price-gap'],
      },
      nodes: [
        {
          config: {
            contextScope: {
              channelId: channel.id,
              permissionScope: [`channel:${channel.id}`],
              sourceRefs: [`channel:${channel.id}`, 'channel-message:message-sales-1'],
              topicRefs: ['topic-price-gap'],
            },
            permissionScope: [`channel:${channel.id}`],
            sourceRefs: [`channel:${channel.id}`, 'channel-message:message-sales-1'],
          },
          id: 'node-context',
          label: '注入上下文',
          type: 'context_injector',
        },
        {
          config: {
            persona: {
              constraints: ['不直接创建机会', '所有外部提交都需要人工确认'],
              role: '预算分析同事',
            },
          },
          id: 'node-persona',
          label: '设置人设',
          type: 'persona_setter',
        },
        {
          config: {
            agent: {
              agentId: 'personal-agent-budget-roi',
              allowedActions: ['summarize', 'draft_message'],
              blockedActions: ['publish_agent', 'submit_to_ontocore'],
              contextRefs: ['context:channel-sales'],
              promptTemplate: '基于频道上下文判断 ROI 证明链路。',
              purpose: '生成预算审批阻塞分析',
              source: 'internal',
            },
          },
          id: 'node-agent-call',
          label: '调用草稿 Agent',
          type: 'agent_caller',
        },
        {
          config: {
            checkpoint: {
              checkpointReason: '确认是否把输出写入频道。',
              decisionOptions: ['approved', 'needs_changes', 'rejected'],
              requiredReviewerRole: 'channel_admin',
            },
          },
          id: 'node-human-review',
          label: '人工确认',
          type: 'human_in_loop',
        },
        {
          config: {
            routes: [
              {
                id: 'route-channel-message',
                idempotencyKey: 'personal-agent:budget-roi:message',
                payloadRef: 'agent-output:budget-roi:summary',
                requiresCheckpoint: true,
                target: 'message',
              },
            ],
          },
          id: 'node-output-route',
          label: '输出到频道',
          type: 'output_router',
        },
        {
          config: {
            evaluation: {
              proposalTarget: 'agent_management',
              ratingOptions: ['采纳', '部分采纳', '退回'],
            },
          },
          id: 'node-evaluation',
          label: '收集评价',
          type: 'evaluation_collector',
        },
      ],
      now: '2026-06-11T10:15:00.000Z',
      requestedStatus: 'published',
      title: '预算 ROI 个人智能体草稿',
      trigger: '频道里出现预算审批阻塞信号',
    });

    expect(result.draft).toMatchObject({
      actorId: actor.id,
      channelId: channel.id,
      contextScope: {
        channelId: channel.id,
        permissionScope: [`channel:${channel.id}`],
        sourceRefs: [`channel:${channel.id}`, 'channel-message:message-sales-1'],
      },
      createdAt: '2026-06-11T10:15:00.000Z',
      externalSubmissionStatus: 'draft',
      productionAgentId: undefined,
      status: 'draft',
      title: '预算 ROI 个人智能体草稿',
      trigger: '频道里出现预算审批阻塞信号',
      updatedAt: '2026-06-11T10:15:00.000Z',
    });
    expect(result.draft.nodes.map((node) => node.type)).toEqual([
      'context_injector',
      'persona_setter',
      'agent_caller',
      'human_in_loop',
      'output_router',
      'evaluation_collector',
    ]);
    expect(result.validationErrors).toEqual([]);
    expect(result.auditEvent).toMatchObject({
      action: 'personal_agent.draft_created',
      actor: actor.name,
      targetId: result.draft.id,
      targetType: 'PersonalAgentWorkflowDraft',
    });
    expect(result.auditEvent.metadata).toMatchObject({
      requestedStatus: 'published',
      storedStatus: 'draft',
      productionAgentId: undefined,
    });
  });

  it('validates personal agent drafts require trigger context agent call human checkpoint and output route', () => {
    const validation = validatePersonalAgentWorkflowDraft({
      contextScope: {
        channelId: 'channel-sales',
        permissionScope: [],
        sourceRefs: [],
      },
      externalSubmissionStatus: 'draft',
      nodes: [
        {
          config: {},
          id: 'node-persona',
          label: '设置人设',
          type: 'persona_setter',
        },
      ],
      productionAgentId: undefined,
      status: 'published',
      title: '缺失关键节点的个人智能体草稿',
      trigger: '',
    });

    expect(validation.isValid).toBe(false);
    expect(validation.errors.map((error) => error.code)).toEqual([
      'missing_trigger',
      'missing_context_scope',
      'missing_agent_call',
      'missing_human_checkpoint',
      'missing_output_route',
      'missing_external_published_agent_id',
    ]);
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

  it('evaluates Workflow Builder conditional branches and skips the inactive branch path', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-12T10:05:00.000Z',
      stepDetails: [
        {
          config: {
            conditionBranch: {
              condition: {
                operator: 'equals',
                value: 'P0',
                variableRef: 'trigger.priority',
              },
              elseStepLabels: ['发送普通记录'],
              thenStepLabels: ['发送高优先级提醒'],
            },
            sourceRefs: ['channel:channel-sales', 'workflow-variable:trigger.priority'],
          },
          id: 'step-branch-priority',
          label: '判断高优先级',
          type: 'condition_branch',
        },
      ],
      steps: ['筛选频道消息', '判断高优先级', '发送高优先级提醒', '发送普通记录'],
      trigger: 'Webhook 传入',
    } as Parameters<typeof buildChannelWorkflowDraftSave>[0] & {
      stepDetails: Array<{
        config: {
          conditionBranch: {
            condition: {
              operator: string;
              value: string;
              variableRef: string;
            };
            elseStepLabels: string[];
            thenStepLabels: string[];
          };
          sourceRefs: string[];
        };
        id: string;
        label: string;
        type: string;
      }>;
    });

    const result = buildChannelWorkflowRunRecord({
      actor,
      draft,
      existingRuns: [],
      inputVariables: {
        'trigger.priority': 'P1',
      },
      now: '2026-06-12T10:06:00.000Z',
      status: 'complete',
    } as Parameters<typeof buildChannelWorkflowRunRecord>[0] & {
      inputVariables: Record<string, string>;
    });

    expect(result.run.stepResults).toEqual([
      expect.objectContaining({ status: 'complete', step: '筛选频道消息' }),
      expect.objectContaining({ status: 'complete', step: '判断高优先级' }),
      expect.objectContaining({ status: 'skipped', step: '发送高优先级提醒' }),
      expect.objectContaining({ status: 'complete', step: '发送普通记录' }),
    ]);
    expect(result.auditEvent.metadata).toMatchObject({
      conditionBranchDecisions: [
        {
          matched: false,
          skippedStepLabels: ['发送高优先级提醒'],
          stepId: 'step-branch-priority',
          variableRef: 'trigger.priority',
        },
      ],
      stepTypes: ['condition_branch'],
    });
  });

  it('preserves Workflow Builder nested conditional branch graph metadata', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-12T10:05:00.000Z',
      stepDetails: [
        {
          config: {
            conditionBranch: {
              condition: {
                operator: 'equals',
                value: 'P0',
                variableRef: 'trigger.priority',
              },
              elseStepLabels: ['发送普通记录'],
              nestedBranches: [
                {
                  condition: {
                    operator: 'equals',
                    value: 'yes',
                    variableRef: 'approval.required',
                  },
                  elseStepLabels: ['直接发送高优先级提醒'],
                  id: 'nested-branch-approval',
                  label: '判断是否需要负责人确认',
                  parentPath: 'then',
                  thenStepLabels: ['请求负责人确认'],
                },
              ],
              thenStepLabels: ['发送高优先级提醒'],
            },
            sourceRefs: ['channel:channel-sales', 'workflow-variable:trigger.priority'],
          },
          id: 'step-branch-priority',
          label: '判断高优先级',
          type: 'condition_branch',
        },
      ],
      steps: ['筛选频道消息', '判断高优先级', '发送高优先级提醒', '发送普通记录'],
      trigger: 'Webhook 传入',
    } as Parameters<typeof buildChannelWorkflowDraftSave>[0] & {
      stepDetails: Array<{
        config: {
          conditionBranch: {
            condition: {
              operator: string;
              value: string;
              variableRef: string;
            };
            elseStepLabels: string[];
            nestedBranches: Array<{
              condition: {
                operator: string;
                value: string;
                variableRef: string;
              };
              elseStepLabels: string[];
              id: string;
              label: string;
              parentPath: string;
              thenStepLabels: string[];
            }>;
            thenStepLabels: string[];
          };
          sourceRefs: string[];
        };
        id: string;
        label: string;
        type: string;
      }>;
    });

    expect(draft.stepDetails?.[0]?.config.conditionBranch).toMatchObject({
      nestedBranches: [
        {
          condition: {
            operator: 'equals',
            value: 'yes',
            variableRef: 'approval.required',
          },
          elseStepLabels: ['直接发送高优先级提醒'],
          id: 'nested-branch-approval',
          label: '判断是否需要负责人确认',
          parentPath: 'then',
          thenStepLabels: ['请求负责人确认'],
        },
      ],
    });
  });

  it('recursively evaluates nested Workflow Builder conditional branches and skips inactive child paths', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const actor =
      snapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ?? snapshot.channelMembers[0];
    const { draft } = buildChannelWorkflowDraftSave({
      actor,
      channel,
      existingDrafts: [],
      now: '2026-06-12T10:05:00.000Z',
      stepDetails: [
        {
          config: {
            conditionBranch: {
              condition: {
                operator: 'equals',
                value: 'P0',
                variableRef: 'trigger.priority',
              },
              elseStepLabels: ['发送普通记录'],
              nestedBranches: [
                {
                  children: [
                    {
                      condition: {
                        operator: 'equals',
                        value: 'required',
                        variableRef: 'security.review',
                      },
                      elseStepLabels: ['负责人直接确认'],
                      id: 'nested-branch-security',
                      label: '判断是否需要安全复核',
                      parentPath: 'then',
                      thenStepLabels: ['安全负责人复核'],
                    },
                  ],
                  condition: {
                    operator: 'equals',
                    value: 'yes',
                    variableRef: 'approval.required',
                  },
                  elseStepLabels: ['直接发送高优先级提醒'],
                  id: 'nested-branch-approval',
                  label: '判断是否需要负责人确认',
                  parentPath: 'then',
                  thenStepLabels: ['请求负责人确认'],
                },
              ],
              thenStepLabels: ['请求负责人确认', '直接发送高优先级提醒'],
            },
            sourceRefs: ['channel:channel-sales', 'workflow-variable:trigger.priority'],
          },
          id: 'step-branch-priority',
          label: '判断高优先级',
          type: 'condition_branch',
        },
      ],
      steps: [
        '筛选频道消息',
        '判断高优先级',
        '请求负责人确认',
        '负责人直接确认',
        '安全负责人复核',
        '直接发送高优先级提醒',
        '发送普通记录',
      ],
      trigger: 'Webhook 传入',
    } as Parameters<typeof buildChannelWorkflowDraftSave>[0] & {
      stepDetails: Array<{
        config: {
          conditionBranch: {
            condition: {
              operator: string;
              value: string;
              variableRef: string;
            };
            elseStepLabels: string[];
            nestedBranches: Array<{
              children: Array<{
                condition: {
                  operator: string;
                  value: string;
                  variableRef: string;
                };
                elseStepLabels: string[];
                id: string;
                label: string;
                parentPath: string;
                thenStepLabels: string[];
              }>;
              condition: {
                operator: string;
                value: string;
                variableRef: string;
              };
              elseStepLabels: string[];
              id: string;
              label: string;
              parentPath: string;
              thenStepLabels: string[];
            }>;
            thenStepLabels: string[];
          };
          sourceRefs: string[];
        };
        id: string;
        label: string;
        type: string;
      }>;
    });

    const result = buildChannelWorkflowRunRecord({
      actor,
      draft,
      existingRuns: [],
      inputVariables: {
        'approval.required': 'yes',
        'security.review': 'not_required',
        'trigger.priority': 'P0',
      },
      now: '2026-06-12T10:06:00.000Z',
      status: 'complete',
    } as Parameters<typeof buildChannelWorkflowRunRecord>[0] & {
      inputVariables: Record<string, string>;
    });

    expect(result.run.stepResults).toEqual([
      expect.objectContaining({ status: 'complete', step: '筛选频道消息' }),
      expect.objectContaining({ status: 'complete', step: '判断高优先级' }),
      expect.objectContaining({ status: 'complete', step: '请求负责人确认' }),
      expect.objectContaining({ status: 'complete', step: '负责人直接确认' }),
      expect.objectContaining({ status: 'skipped', step: '安全负责人复核' }),
      expect.objectContaining({ status: 'skipped', step: '直接发送高优先级提醒' }),
      expect.objectContaining({ status: 'skipped', step: '发送普通记录' }),
    ]);
    expect(result.auditEvent.metadata).toMatchObject({
      conditionBranchDecisions: [
        {
          matched: true,
          skippedStepLabels: ['发送普通记录'],
          stepId: 'step-branch-priority',
          stepLabel: '判断高优先级',
          variableRef: 'trigger.priority',
        },
        {
          branchId: 'nested-branch-approval',
          branchLabel: '判断是否需要负责人确认',
          matched: true,
          parentPath: 'then',
          skippedStepLabels: ['直接发送高优先级提醒'],
          stepId: 'step-branch-priority',
          variableRef: 'approval.required',
        },
        {
          branchId: 'nested-branch-security',
          branchLabel: '判断是否需要安全复核',
          matched: false,
          parentPath: 'then',
          skippedStepLabels: ['安全负责人复核'],
          stepId: 'step-branch-priority',
          variableRef: 'security.review',
        },
      ],
      inputVariableRefs: ['approval.required', 'security.review', 'trigger.priority'],
      stepTypes: ['condition_branch'],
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
