/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ProjectResourceCapacityModel } from '../../domain/projectResourceCapacity';
import { ProjectResourcePlanner } from './ProjectResourcePlanner';

const model: ProjectResourceCapacityModel = {
  conflicts: [
    {
      allocationPercent: 115,
      memberId: 'member-dev-a',
      memberName: '研发 A',
      overloadPercent: 15,
      projectTitles: ['自营收车', '门店销售'],
      recommendedAction: '优先保障 S 级项目 自营收车，调整 门店销售 的排期或资源。',
      week: '2026-W28',
    },
  ],
  memberRows: [
    {
      memberId: 'member-dev-a',
      memberName: '研发 A',
      weeks: [
        {
          allocationPercent: 115,
          isOverloaded: true,
          projectTitles: ['自营收车', '门店销售'],
          week: '2026-W28',
        },
      ],
    },
  ],
  summary: {
    overloadedMembers: 1,
    protectedSProjects: 1,
    totalAllocations: 2,
    totalMembers: 1,
  },
};

describe('ProjectResourcePlanner', () => {
  it('opens resource conflict details from the compact conflict queue', async () => {
    const user = userEvent.setup();

    render(<ProjectResourcePlanner model={model} />);

    const planner = screen.getByRole('region', { name: '项目资源排期' });
    expect(within(planner).getByRole('heading', { name: '资源排期' })).toBeTruthy();
    expect(within(planner).getByRole('region', { name: '资源热力图' })).toBeTruthy();
    expect(within(planner).getByRole('region', { name: '资源冲突队列' })).toBeTruthy();
    expect(within(planner).queryByRole('complementary', { name: '资源冲突详情' })).toBeNull();

    await user.click(within(planner).getByRole('button', { name: '查看资源冲突：研发 A 2026-W28' }));

    const detail = within(planner).getByRole('complementary', { name: '资源冲突详情' });
    expect(within(detail).getByRole('heading', { name: '研发 A' })).toBeTruthy();
    expect(within(detail).getByText('优先保障 S 级项目 自营收车，调整 门店销售 的排期或资源。')).toBeTruthy();
  });
});
