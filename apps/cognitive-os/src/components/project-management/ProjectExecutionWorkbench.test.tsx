/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ProjectExecutionModel } from '../../domain/projectExecutionModel';
import { ProjectExecutionWorkbench } from './ProjectExecutionWorkbench';

const model: ProjectExecutionModel = {
  boardColumns: [
    { count: 0, items: [], label: '未开始', status: 'not_started' },
    {
      count: 1,
      items: [
        {
          assigneeId: 'member-dev',
          dependsOn: [],
          dueDate: '2026-07-18',
          id: 'work-1',
          kind: 'requirement',
          priority: 'P1',
          projectId: 'project-owned-cars',
          projectTitle: '自营收车',
          sourceRefs: ['canvas:brd-owned-cars'],
          startDate: '2026-07-08',
          status: 'in_progress',
          title: '收车线索自动分配',
          workflowStateId: 'state-in-progress',
        },
      ],
      label: '进行中',
      status: 'in_progress',
    },
    { count: 0, items: [], label: '阻塞', status: 'blocked' },
    { count: 0, items: [], label: '完成', status: 'done' },
  ],
  dependencyWarnings: [],
  listItems: [],
  summary: {
    blocked: 0,
    completionPercent: 42,
    done: 3,
    inProgress: 1,
    overdue: 0,
    total: 7,
  },
  timeline: [
    {
      dueDate: '2026-07-18',
      id: 'work-1',
      lane: '自营收车',
      startDate: '2026-07-08',
      status: 'in_progress',
      title: '收车线索自动分配',
    },
  ],
};

describe('ProjectExecutionWorkbench', () => {
  it('keeps execution work visible through compact views and opens details on selection', async () => {
    const user = userEvent.setup();
    const onOpenProjectChannel = vi.fn();

    render(<ProjectExecutionWorkbench model={model} onOpenProjectChannel={onOpenProjectChannel} />);

    const workbench = screen.getByRole('region', { name: '项目执行工作台' });
    expect(within(workbench).getByRole('heading', { name: '项目执行' })).toBeTruthy();
    expect(within(workbench).getByRole('toolbar', { name: '执行视图' })).toBeTruthy();
    expect(within(workbench).getByRole('region', { name: '执行看板摘要' })).toBeTruthy();
    expect(within(workbench).getByRole('region', { name: '执行时间线' })).toBeTruthy();
    expect(within(workbench).queryByRole('complementary', { name: '执行工作项详情' })).toBeNull();

    await user.click(within(workbench).getByRole('button', { name: '查看执行工作项：收车线索自动分配' }));

    const detail = within(workbench).getByRole('complementary', { name: '执行工作项详情' });
    expect(within(detail).getByRole('heading', { name: '收车线索自动分配' })).toBeTruthy();

    await user.click(within(detail).getByRole('button', { name: '打开项目频道：自营收车' }));
    expect(onOpenProjectChannel).toHaveBeenCalledWith('project-owned-cars');
  });
});
