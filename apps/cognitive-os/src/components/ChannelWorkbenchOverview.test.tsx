/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChannelWorkbenchOverview } from './ChannelWorkbenchOverview';
import type { ChannelWorkbenchModel } from './channelWorkbenchModel';

const model: ChannelWorkbenchModel = {
  activeLists: [
    {
      commentCount: 2,
      id: 'list-evidence',
      itemCount: 5,
      openItemCount: 3,
      title: '证据请求',
      updatedAt: '2026-06-22T08:00:00.000Z',
      viewCount: 2,
    },
  ],
  attentionItems: [
    {
      count: 2,
      detail: '等待频道管理员确认的工作流发布',
      kind: 'workflow_approval',
      label: '工作流待审批',
      target: 'workflow',
    },
  ],
  huddleFollowUps: [
    {
      id: 'huddle-risk',
      openActionCount: 3,
      title: '续约风险抱团',
      updatedAt: '2026-06-22T09:00:00.000Z',
    },
  ],
  recentCanvases: [
    {
      blockCount: 4,
      id: 'canvas-validation',
      sourceCount: 3,
      title: 'Idea 验证文档',
      updatedAt: '2026-06-22T09:00:00.000Z',
    },
  ],
  workflowCards: [
    {
      id: 'workflow-roi',
      latestRunStatus: 'awaiting_user_action',
      sourceCount: 2,
      statusLabel: '已发布',
      stepCount: 4,
      title: 'Submit ROI evidence request',
      updatedAt: '2026-06-22T10:00:00.000Z',
    },
  ],
};

describe('ChannelWorkbenchOverview', () => {
  afterEach(() => cleanup());

  it('renders work starters attention and operational objects', () => {
    render(
      <ChannelWorkbenchOverview
        model={model}
        onCreateCanvas={vi.fn()}
        onCreateHuddleNote={vi.fn()}
        onCreateList={vi.fn()}
        onOpenCanvas={vi.fn()}
        onOpenDiscussion={vi.fn()}
        onOpenList={vi.fn()}
        onOpenWorkflow={vi.fn()}
      />,
    );

    const overview = screen.getByRole('region', { name: '频道工作台' });
    expect(overview.className).toContain('channel-workbench-overview');
    expect(within(overview).getByRole('region', { name: '工作台关注事项' }).className).toContain(
      'channel-workbench-attention',
    );
    expect(within(overview).getByText('工作流待审批')).toBeTruthy();
    expect(within(overview).getByRole('button', { name: '新建文档' })).toBeTruthy();
    expect(within(overview).getByRole('button', { name: '新建 List' })).toBeTruthy();
    expect(within(overview).getByRole('button', { name: '创建工作流' })).toBeTruthy();
    expect(within(overview).getByRole('button', { name: '记录抱团' })).toBeTruthy();
    expect(within(overview).getByRole('button', { name: '打开文档：Idea 验证文档' })).toBeTruthy();
    expect(within(overview).getByRole('button', { name: '打开 List：证据请求' })).toBeTruthy();
    expect(within(overview).getByRole('button', { name: '打开工作流：Submit ROI evidence request' })).toBeTruthy();
    expect(within(overview).getByText('续约风险抱团')).toBeTruthy();
  });

  it('routes workbench actions through callbacks', async () => {
    const onCreateCanvas = vi.fn();
    const onCreateList = vi.fn();
    const onCreateHuddleNote = vi.fn();
    const onOpenCanvas = vi.fn();
    const onOpenList = vi.fn();
    const onOpenWorkflow = vi.fn();
    const onOpenDiscussion = vi.fn();

    render(
      <ChannelWorkbenchOverview
        model={model}
        onCreateCanvas={onCreateCanvas}
        onCreateHuddleNote={onCreateHuddleNote}
        onCreateList={onCreateList}
        onOpenCanvas={onOpenCanvas}
        onOpenDiscussion={onOpenDiscussion}
        onOpenList={onOpenList}
        onOpenWorkflow={onOpenWorkflow}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '新建文档' }));
    await userEvent.click(screen.getByRole('button', { name: '新建 List' }));
    await userEvent.click(screen.getByRole('button', { name: '创建工作流' }));
    await userEvent.click(screen.getByRole('button', { name: '记录抱团' }));
    await userEvent.click(screen.getByRole('button', { name: '打开文档：Idea 验证文档' }));
    await userEvent.click(screen.getByRole('button', { name: '打开 List：证据请求' }));
    await userEvent.click(screen.getByRole('button', { name: '打开工作流：Submit ROI evidence request' }));
    await userEvent.click(screen.getByRole('button', { name: '查看讨论' }));

    expect(onCreateCanvas).toHaveBeenCalledTimes(1);
    expect(onCreateList).toHaveBeenCalledTimes(1);
    expect(onOpenWorkflow).toHaveBeenCalledWith(undefined);
    expect(onOpenWorkflow).toHaveBeenCalledWith('workflow-roi');
    expect(onCreateHuddleNote).toHaveBeenCalledTimes(1);
    expect(onOpenCanvas).toHaveBeenCalledWith('canvas-validation');
    expect(onOpenList).toHaveBeenCalledWith('list-evidence');
    expect(onOpenDiscussion).toHaveBeenCalledTimes(1);
  });
});
