// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import type { ChannelMember, ChannelWorkflowDraft } from '../domain/types';
import { SignalHubWorkflowDashboard } from './SignalHubWorkflowDashboard';

describe('SignalHubWorkflowDashboard', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows template dry-run version and manager metadata in the operator panel', async () => {
    const members: ChannelMember[] = [
      {
        channelId: 'channel-sales',
        id: 'member-sales-owner',
        isAdmin: true,
        kind: 'human',
        name: '销售负责人',
        presence: 'online',
        role: '频道管理员',
      },
      {
        channelId: 'channel-sales',
        id: 'member-cs',
        kind: 'human',
        name: '客户成功',
        presence: 'away',
        role: '频道成员',
      },
    ];
    const draft: ChannelWorkflowDraft = {
      actorId: 'member-sales-owner',
      approval: {
        requiredApproverRole: 'channel_admin',
        status: 'approved',
      },
      channelId: 'channel-sales',
      createdAt: '2026-06-20T11:05:00.000Z',
      id: 'workflow-draft-sales-summary',
      scope: {
        approvalRequired: true,
        channelIds: ['channel-sales'],
        kind: 'channel',
        label: 'Sales 频道内工作流',
        readChannelIds: [],
        requiredApproverRole: 'channel_admin',
        visibility: 'channel',
      },
      sourceRefs: ['channel:channel-sales', 'workflow-template:daily-channel-summary'],
      status: 'published',
      steps: ['发送每日摘要', '创建 Jira 草稿'],
      template: {
        id: 'daily-channel-summary',
        sourceRef: 'workflow-template:daily-channel-summary',
      },
      testRunSummary: {
        dryRunStatus: 'in_progress',
        externalActionCount: 1,
        runtimeStepCount: 1,
        stepCount: 2,
        variableKeys: ['channel_name', 'trigger_user'],
      },
      title: '每日销售摘要',
      trigger: '按时间表',
      updatedAt: '2026-06-20T11:10:00.000Z',
      versionSummary: {
        changedFields: ['sourceRefs', 'stepDetails', 'steps'],
        previousUpdatedAt: '2026-06-20T11:05:00.000Z',
        sourceRefDelta: 1,
        stepDelta: 1,
        summary: '步骤 +1 · 来源 +1 · 配置已更新',
        triggerChanged: false,
      },
    };

    render(
      <SignalHubWorkflowDashboard
        channelMembers={members}
        currentActorId="member-sales-owner"
        workflowDrafts={[draft]}
      />,
    );

    const details = screen.getByRole('complementary', { name: 'Workflow 运营详情' });
    expect(within(details).getByText('模板来源')).toBeTruthy();
    expect(within(details).getByText('daily-channel-summary')).toBeTruthy();
    expect(within(details).getByText('测试运行')).toBeTruthy();
    expect(within(details).getByText('in_progress · 2 个步骤 · 1 个运行节点')).toBeTruthy();
    expect(within(details).getByText('变量：channel_name、trigger_user')).toBeTruthy();
    expect(within(details).getByText('版本摘要')).toBeTruthy();
    expect(within(details).getByText('步骤 +1 · 来源 +1 · 配置已更新')).toBeTruthy();
    expect(within(details).queryByRole('region', { name: '每日销售摘要 版本变化' })).toBeNull();
    await userEvent.click(within(details).getByRole('button', { name: '查看版本变化' }));
    const versionDetails = within(details).getByRole('region', { name: '每日销售摘要 版本变化' });
    expect(within(versionDetails).getByText('变更字段：来源引用、步骤配置、步骤列表')).toBeTruthy();
    expect(within(versionDetails).getByText('步骤变化：+1')).toBeTruthy();
    expect(within(versionDetails).getByText('来源变化：+1')).toBeTruthy();
    expect(within(versionDetails).getByText('触发器：未变更')).toBeTruthy();
    expect(within(versionDetails).getByText('上一版本：2026-06-20T11:05:00.000Z')).toBeTruthy();
    await userEvent.click(within(details).getByRole('button', { name: '收起版本变化' }));
    expect(within(details).queryByRole('region', { name: '每日销售摘要 版本变化' })).toBeNull();
    expect(within(details).getAllByText('Managers').length).toBeGreaterThan(0);
    expect(within(details).getAllByText('销售负责人').length).toBeGreaterThan(0);
  });

  it('shows a compact saved-workflow filter summary and reset action', async () => {
    const members: ChannelMember[] = [
      {
        channelId: 'channel-sales',
        id: 'member-sales-owner',
        isAdmin: true,
        kind: 'human',
        name: '销售负责人',
        presence: 'online',
        role: '频道管理员',
      },
      {
        channelId: 'channel-sales',
        id: 'member-cs',
        kind: 'human',
        name: '客户成功',
        presence: 'away',
        role: '频道成员',
      },
    ];
    const createDraft = (patch: Partial<ChannelWorkflowDraft>): ChannelWorkflowDraft => ({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      createdAt: '2026-06-22T09:00:00.000Z',
      id: 'workflow-draft-summary',
      scope: {
        approvalRequired: false,
        channelIds: ['channel-sales'],
        kind: 'channel',
        label: '频道内工作流',
        readChannelIds: [],
        requiredApproverRole: 'channel_admin',
        visibility: 'channel',
      },
      sourceRefs: ['channel:channel-sales'],
      status: 'published',
      steps: ['筛选频道消息', '向频道发送消息'],
      title: '每日销售摘要',
      trigger: '按时间表',
      updatedAt: '2026-06-22T09:10:00.000Z',
      ...patch,
    });

    render(
      <SignalHubWorkflowDashboard
        channelMembers={members}
        currentActorId="member-sales-owner"
        workflowDrafts={[
          createDraft({ id: 'workflow-draft-daily' }),
          createDraft({
            actorId: 'member-cs',
            id: 'workflow-draft-webhook',
            scope: {
              approvalRequired: false,
              channelIds: ['channel-sales'],
              kind: 'personal',
              label: '个人私有工作流',
              readChannelIds: [],
              requiredApproverRole: 'self',
              visibility: 'private',
            },
            status: 'draft',
            title: 'Webhook 客户线索',
            trigger: 'Webhook 传入',
          }),
        ]}
      />,
    );

    const dashboard = screen.getByRole('region', { name: '工作流程仪表盘' });
    const savedWorkflows = within(dashboard).getByRole('region', { name: '已保存工作流' });
    expect(screen.queryByRole('status', { name: '工作流筛选摘要' })).toBeNull();

    await userEvent.selectOptions(within(dashboard).getByLabelText('负责人'), 'member-sales-owner');
    await userEvent.selectOptions(within(dashboard).getByLabelText('触发器'), '按时间表');
    await userEvent.selectOptions(within(dashboard).getByLabelText('状态'), 'published');
    await userEvent.selectOptions(within(dashboard).getByLabelText('可见范围'), 'channel');

    const summary = await screen.findByRole('status', { name: '工作流筛选摘要' });
    expect(summary.textContent).toContain('筛选中：销售负责人 · 按时间表 · 已发布 · 频道内，1/2 个');
    expect(within(savedWorkflows).getByText('每日销售摘要')).toBeTruthy();
    expect(within(savedWorkflows).queryByText('Webhook 客户线索')).toBeNull();

    await userEvent.selectOptions(within(dashboard).getByLabelText('可见范围'), 'private');
    expect(within(savedWorkflows).getByText('暂无匹配的工作流')).toBeTruthy();
    expect(within(savedWorkflows).getByText('清空筛选后可查看全部保存的工作流。')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '清空工作流筛选' }));
    expect(screen.queryByRole('status', { name: '工作流筛选摘要' })).toBeNull();
    expect(within(savedWorkflows).getByText('每日销售摘要')).toBeTruthy();
    expect(within(savedWorkflows).getByText('Webhook 客户线索')).toBeTruthy();
  });

  it('shows disabled manager-only actions with the permission reason for non-managers', () => {
    const members: ChannelMember[] = [
      {
        channelId: 'channel-sales',
        id: 'member-sales-owner',
        isAdmin: true,
        kind: 'human',
        name: '销售负责人',
        presence: 'online',
        role: '频道管理员',
      },
      {
        channelId: 'channel-sales',
        id: 'member-cs',
        kind: 'human',
        name: '客户成功',
        presence: 'online',
        role: '频道成员',
      },
    ];
    const draft: ChannelWorkflowDraft = {
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      createdAt: '2026-06-22T09:00:00.000Z',
      id: 'workflow-draft-manager-guard',
      scope: {
        approvalRequired: false,
        channelIds: ['channel-sales'],
        kind: 'channel',
        label: '频道内工作流',
        readChannelIds: [],
        requiredApproverRole: 'channel_admin',
        visibility: 'channel',
      },
      sourceRefs: ['channel:channel-sales'],
      status: 'published',
      steps: ['筛选频道消息', '向频道发送消息'],
      title: '每日销售摘要',
      trigger: '按时间表',
      updatedAt: '2026-06-22T09:10:00.000Z',
    };

    render(
      <SignalHubWorkflowDashboard
        channelMembers={members}
        currentActorId="member-cs"
        workflowDrafts={[draft]}
      />,
    );

    const details = screen.getByRole('complementary', { name: 'Workflow 运营详情' });
    const disabledAction = within(details).getByRole('button', { name: '禁用工作流（无权限）' });
    expect((disabledAction as HTMLButtonElement).disabled).toBe(true);
    expect(within(details).getByText('只能由创建者或频道管理员管理此工作流。')).toBeTruthy();
  });
});
