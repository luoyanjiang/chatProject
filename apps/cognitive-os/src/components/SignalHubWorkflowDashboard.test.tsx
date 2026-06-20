// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { ChannelMember, ChannelWorkflowDraft } from '../domain/types';
import { SignalHubWorkflowDashboard } from './SignalHubWorkflowDashboard';

describe('SignalHubWorkflowDashboard', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows template dry-run version and manager metadata in the operator panel', () => {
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
    expect(within(details).getAllByText('Managers').length).toBeGreaterThan(0);
    expect(within(details).getAllByText('销售负责人').length).toBeGreaterThan(0);
  });
});
