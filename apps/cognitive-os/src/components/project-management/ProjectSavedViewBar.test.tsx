/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ProjectManagementSavedView } from '../../domain/projectManagementSavedViews';
import { ProjectSavedViewBar } from './ProjectSavedViewBar';

const views: ProjectManagementSavedView[] = [
  {
    columnPreset: ['project'],
    count: 7,
    description: '组织内所有项目的治理视图。',
    filterKey: 'all',
    id: 'pmo-all',
    label: '全部项目',
  },
  {
    columnPreset: ['project', 'risk'],
    count: 2,
    description: '阻塞、退回、效果缺失或高风险项目。',
    filterKey: 'blocked',
    id: 'pmo-blocked',
    label: '风险阻塞',
  },
];

describe('ProjectSavedViewBar', () => {
  it('renders compact saved-view buttons and reports selection', async () => {
    const user = userEvent.setup();
    const onSelectView = vi.fn();

    render(<ProjectSavedViewBar activeViewId="pmo-all" onSelectView={onSelectView} views={views} />);

    const toolbar = screen.getByRole('toolbar', { name: '项目保存视图' });
    expect(within(toolbar).getByRole('button', { name: '项目保存视图：全部项目，7 项' }).getAttribute('aria-pressed')).toBe(
      'true',
    );

    await user.click(within(toolbar).getByRole('button', { name: '项目保存视图：风险阻塞，2 项' }));

    expect(onSelectView).toHaveBeenCalledWith('pmo-blocked');
  });
});
