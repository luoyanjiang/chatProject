/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { ProjectPriorityWorkbench } from './ProjectPriorityWorkbench';

afterEach(() => {
  cleanup();
});

describe('ProjectPriorityWorkbench', () => {
  it('renders the priority table, labeled matrix, and detail inspector', () => {
    render(<ProjectPriorityWorkbench channelId="channel-sales" channelName="销售增长项目" selectedModelId="rice" />);

    expect(screen.getByRole('region', { name: '项目优先级工作台' })).toBeTruthy();
    const table = screen.getByRole('table', { name: '项目优先级表' });
    expect(table).toBeTruthy();
    expect(within(table).queryByRole('columnheader', { name: 'Model' })).toBeNull();
    expect(within(table).getByRole('columnheader', { name: '评估值' })).toBeTruthy();
    expect(screen.getByRole('region', { name: '项目优先级矩阵' })).toBeTruthy();
    expect(screen.getByRole('complementary', { name: '项目优先级详情' })).toBeTruthy();

    for (const projectName of ['自营收车', '品类动效', 'DCN', '门店销售', '加盟商专项', '经销模式专项', 'C2C专项']) {
      expect(within(table).getByText(projectName)).toBeTruthy();
    }

    const matrix = screen.getByRole('region', { name: '项目优先级矩阵' });
    expect(within(matrix).getByRole('button', { name: '矩阵选择项目：自营收车' })).toBeTruthy();
    expect(within(matrix).getByRole('button', { name: '矩阵选择项目：C2C专项' })).toBeTruthy();
  });

  it('selects projects from table rows and matrix labels', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-sales" channelName="销售增长项目" selectedModelId="rice" />);

    await user.click(screen.getByRole('button', { name: '选择项目：加盟商专项' }));
    expect(within(screen.getByRole('complementary', { name: '项目优先级详情' })).getByDisplayValue('加盟商专项')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '矩阵选择项目：C2C专项' }));
    expect(within(screen.getByRole('complementary', { name: '项目优先级详情' })).getByDisplayValue('C2C专项')).toBeTruthy();
  });

  it('uses the channel-selected model values and recalculates after edits', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-sales" channelName="销售增长项目" selectedModelId="wsjf" />);

    const table = screen.getByRole('table', { name: '项目优先级表' });
    expect(within(table).getAllByText(/Business value/)).toHaveLength(7);
    expect(screen.getByText('频道管理模型：WSJF')).toBeTruthy();

    const inspector = screen.getByRole('complementary', { name: '项目优先级详情' });
    const scoreBefore = within(inspector).getByLabelText('当前优先级分数').textContent;
    const jobSizeInput = within(inspector).getByRole('spinbutton', { name: 'Job size' });

    await user.clear(jobSizeInput);
    await user.type(jobSizeInput, '40');

    expect(within(inspector).getByLabelText('当前优先级分数').textContent).not.toBe(scoreBefore);
    expect(within(table).queryByText('RICE')).toBeNull();
  });
});
