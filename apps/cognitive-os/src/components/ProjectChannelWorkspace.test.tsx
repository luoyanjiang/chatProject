/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProjectChannelWorkspace } from './ProjectChannelWorkspace';

afterEach(() => {
  cleanup();
});

describe('ProjectChannelWorkspace', () => {
  it('renders a project-channel BRD canvas with fixed non-deletable blocks', () => {
    render(<ProjectChannelWorkspace channelId="channel-project-owned-cars" channelName="自营收车" />);

    const workspace = screen.getByRole('region', { name: '自营收车 项目频道' });
    expect(within(workspace).getByText('BRD 编写')).toBeTruthy();
    expect(within(workspace).getByRole('region', { name: '业务需求文档 Canvas' })).toBeTruthy();
    expect(within(workspace).getByRole('button', { name: '申请立项' })).toBeTruthy();
    expect(within(workspace).getByRole('button', { name: '市场机会' })).toBeTruthy();
    expect(within(workspace).queryByRole('button', { name: '删除市场机会' })).toBeNull();
    expect(within(workspace).getByText('固定模板块不可删除')).toBeTruthy();
  });

  it('renders the tenant-standard project requirements List with completion summary', () => {
    render(<ProjectChannelWorkspace channelId="channel-project-owned-cars" channelName="自营收车" />);

    const table = screen.getByRole('table', { name: '项目需求 List' });
    expect(table).toBeTruthy();
    for (const column of ['Key', '标题', '描述', '需求文档链接', '产品经理', '开发负责人', '测试负责人', '开始日期', '完成日期', '状态', '优先级', '标签']) {
      expect(within(table).getByRole('columnheader', { name: column })).toBeTruthy();
    }
    expect(screen.getByText(/完成度/)).toBeTruthy();
  });

  it('opens a submission dialog with required initiation metadata and emits a snapshot', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn();

    render(
      <ProjectChannelWorkspace
        channelId="channel-project-owned-cars"
        channelName="自营收车"
        onSubmitInitiation={handleSubmit}
      />,
    );

    await user.click(screen.getByRole('button', { name: '申请立项' }));

    const dialog = screen.getByRole('dialog', { name: '申请立项' });
    expect(within(dialog).getByLabelText('项目 Owner')).toBeTruthy();
    expect(within(dialog).getByLabelText('项目合伙人')).toBeTruthy();
    expect(within(dialog).getByLabelText('涉及领域')).toBeTruthy();
    expect(within(dialog).getByLabelText('里程碑规划')).toBeTruthy();
    expect(within(dialog).getByLabelText('资源估算')).toBeTruthy();

    await user.click(within(dialog).getByRole('button', { name: '提交立项申请' }));

    expect(handleSubmit).toHaveBeenCalledTimes(1);
    expect(handleSubmit.mock.calls[0][0]).toMatchObject({
      projectChannelId: 'channel-project-owned-cars',
      projectTitle: '自营收车',
      status: 'submitted',
    });
    expect(screen.getByText('已提交到项目管理频道立项池')).toBeTruthy();
  });
});
