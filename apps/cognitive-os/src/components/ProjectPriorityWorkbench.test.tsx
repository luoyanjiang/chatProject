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
    render(<ProjectPriorityWorkbench channelId="channel-sales" channelName="销售增长项目" />);

    expect(screen.getByRole('region', { name: '需求优先级工作台' })).toBeTruthy();
    expect(screen.getByRole('table', { name: '需求优先级表' })).toBeTruthy();
    expect(screen.getByRole('region', { name: '需求优先级矩阵' })).toBeTruthy();
    expect(screen.getByRole('complementary', { name: '需求优先级详情' })).toBeTruthy();

    const matrix = screen.getByRole('region', { name: '需求优先级矩阵' });
    expect(within(matrix).getByRole('button', { name: '矩阵选择项目：Enterprise onboarding signal loop' })).toBeTruthy();
    expect(within(matrix).getByRole('button', { name: '矩阵选择项目：Partner API billing bridge' })).toBeTruthy();
    expect(
      within(matrix).getByRole('button', { name: '矩阵选择项目：Internal docs quality refresh' }).className,
    ).toContain('edge-right');
  });

  it('selects projects from table rows and matrix labels', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-sales" channelName="销售增长项目" />);

    await user.click(screen.getByRole('button', { name: '选择项目：Partner API billing bridge' }));
    expect(within(screen.getByRole('complementary', { name: '需求优先级详情' })).getByDisplayValue('Partner API billing bridge')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '矩阵选择项目：Internal docs quality refresh' }));
    expect(
      within(screen.getByRole('complementary', { name: '需求优先级详情' })).getByDisplayValue(
        'Internal docs quality refresh',
      ),
    ).toBeTruthy();
  });

  it('updates score, rank, and matrix after editing scoring fields', async () => {
    const user = userEvent.setup();

    render(<ProjectPriorityWorkbench channelId="channel-sales" channelName="销售增长项目" />);

    const inspector = screen.getByRole('complementary', { name: '需求优先级详情' });
    const scoreBefore = within(inspector).getByLabelText('当前优先级分数').textContent;
    const effortInput = within(inspector).getByRole('spinbutton', { name: 'Effort' });

    await user.clear(effortInput);
    await user.type(effortInput, '40');

    expect(within(inspector).getByLabelText('当前优先级分数').textContent).not.toBe(scoreBefore);
    expect(within(screen.getByRole('table', { name: '需求优先级表' })).getAllByRole('row')[1].textContent).toContain(
      'Partner API billing bridge',
    );
  });
});
