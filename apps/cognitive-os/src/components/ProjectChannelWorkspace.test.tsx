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

  it('updates requirement status and completion summary inside the project List', async () => {
    const user = userEvent.setup();

    render(<ProjectChannelWorkspace channelId="channel-project-owned-cars" channelName="自营收车" />);

    const list = screen.getByRole('region', { name: '项目需求 List' });
    expect(within(list).getByText(/完成度 0%/)).toBeTruthy();

    const statusSelect = within(list).getByLabelText('状态：自营收-REQ-001') as HTMLSelectElement;
    expect(statusSelect.value).toBe('open');

    await user.selectOptions(statusSelect, 'done');

    expect(statusSelect.value).toBe('done');
    expect(within(list).getByText(/完成度 100% · 1\/1/)).toBeTruthy();
  });

  it('lets users edit fixed BRD sections and updates AI readiness immediately', async () => {
    const user = userEvent.setup();

    render(<ProjectChannelWorkspace channelId="channel-project-owned-cars" channelName="自营收车" />);

    const canvas = screen.getByRole('region', { name: '业务需求文档 Canvas' });
    const readinessPanel = screen.getByRole('complementary', { name: 'AI BRD 预检' });

    expect(within(readinessPanel).getByText('8%')).toBeTruthy();
    expect(within(readinessPanel).getByText('核心假设证据缺失')).toBeTruthy();

    await user.click(within(canvas).getByRole('button', { name: '核心假设证据' }));

    const evidenceEditor = within(canvas).getByRole('textbox', { name: '核心假设证据' }) as HTMLTextAreaElement;
    expect(evidenceEditor.value).toBe('');
    expect(evidenceEditor.getAttribute('placeholder')).toBe('待补齐此模块内容。');

    await user.type(
      evidenceEditor,
      '数据分析：自营收车线索转化率低于目标 18%。用户访谈：12 位门店顾问反馈估价等待过长。竞对调研：即时估价可提升成交。',
    );

    expect(evidenceEditor.value).toContain('用户访谈');
    expect(within(readinessPanel).getByText('15%')).toBeTruthy();
    expect(within(readinessPanel).queryByText('核心假设证据缺失')).toBeNull();
    expect(within(readinessPanel).queryByText('核心假设缺少证据引用')).toBeNull();

    await user.click(within(canvas).getByRole('button', { name: '市场机会' }));
    await user.click(within(canvas).getByRole('button', { name: '核心假设证据' }));

    expect((within(canvas).getByRole('textbox', { name: '核心假设证据' }) as HTMLTextAreaElement).value).toContain(
      '用户访谈',
    );
  });

  it('uses local AI assistance to draft the active BRD section as editable content', async () => {
    const user = userEvent.setup();

    render(<ProjectChannelWorkspace channelId="channel-project-owned-cars" channelName="自营收车" />);

    const canvas = screen.getByRole('region', { name: '业务需求文档 Canvas' });
    const readinessPanel = screen.getByRole('complementary', { name: 'AI BRD 预检' });

    await user.click(within(canvas).getByRole('button', { name: '用户 / 客户问题' }));

    const problemEditor = within(canvas).getByRole('textbox', { name: '用户 / 客户问题' }) as HTMLTextAreaElement;
    expect(problemEditor.value).toBe('');

    await user.click(within(canvas).getByRole('button', { name: 'AI 起草当前模块：用户 / 客户问题' }));

    expect(problemEditor.value).toContain('自营收车');
    expect(problemEditor.value).toContain('目标用户');
    expect(within(readinessPanel).getByText('15%')).toBeTruthy();
  });

  it('keeps initiation submission gated until the BRD precheck passes', async () => {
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
    const submitButton = within(dialog).getByRole('button', { name: '提交立项申请' }) as HTMLButtonElement;

    expect(within(dialog).getByText(/AI 预检未通过/)).toBeTruthy();
    expect(submitButton.disabled).toBe(true);

    await user.click(within(dialog).getByRole('button', { name: '关闭申请立项' }));

    expect(handleSubmit).not.toHaveBeenCalled();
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

    await user.click(screen.getByRole('button', { name: 'AI 补齐缺失模块' }));
    expect(screen.getByText('当前 BRD 可以提交立项。')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '申请立项' }));

    const dialog = screen.getByRole('dialog', { name: '申请立项' });
    expect(within(dialog).getByLabelText('项目 Owner')).toBeTruthy();
    expect(within(dialog).getByLabelText('项目合伙人')).toBeTruthy();
    expect(within(dialog).getByLabelText('涉及领域')).toBeTruthy();
    expect(within(dialog).getByLabelText('里程碑规划')).toBeTruthy();
    expect(within(dialog).getByLabelText('资源估算')).toBeTruthy();
    expect((within(dialog).getByRole('button', { name: '提交立项申请' }) as HTMLButtonElement).disabled).toBe(false);

    await user.click(within(dialog).getByRole('button', { name: '提交立项申请' }));

    expect(handleSubmit).toHaveBeenCalledTimes(1);
    expect(handleSubmit.mock.calls[0][0]).toMatchObject({
      projectChannelId: 'channel-project-owned-cars',
      projectTitle: '自营收车',
      status: 'submitted',
    });
    expect(handleSubmit.mock.calls[0][0].evidenceRefs).toContain('canvas:project-brd-channel-project-owned-cars');
    expect(screen.getByText('已提交到项目管理频道立项池')).toBeTruthy();
  });
});
