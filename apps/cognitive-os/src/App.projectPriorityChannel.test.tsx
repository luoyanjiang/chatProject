/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App project priority channel integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-project-priority-channel');
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('opens project priority channel tab and recalculates ranking from inspector edits', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T08:00:00.000Z');

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'priority' as typeof snapshot.uiState.activeChannelTab,
          activeView: 'channelManagement',
          selectedChannelId: 'channel-project-management',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    await user.selectOptions(await screen.findByRole('combobox', { name: '项目优先级模型' }), 'wsjf');
    const projectManagementRow = screen.getByRole('heading', { name: '项目管理' }).closest('article');
    expect(projectManagementRow).toBeTruthy();
    await user.click(within(projectManagementRow as HTMLElement).getByRole('button', { name: '打开频道' }));

    await user.click(await screen.findByRole('button', { name: '项目优先级' }));
    const workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    const inspector = within(workbench).getByRole('complementary', { name: '项目优先级详情' });
    const scoreBefore = within(inspector).getByLabelText('当前优先级分数').textContent;
    const jobSizeInput = within(inspector).getByRole('spinbutton', { name: 'Job size' });

    await user.clear(jobSizeInput);
    await user.type(jobSizeInput, '40');

    expect(within(inspector).getByLabelText('当前优先级分数').textContent).not.toBe(scoreBefore);
    expect(within(workbench).getByRole('button', { name: '矩阵选择项目：自营收车' })).toBeTruthy();
    expect(within(workbench).getAllByText(/Business value/).length).toBeGreaterThan(0);
    expect(within(workbench).getByRole('table', { name: '项目优先级表' }).querySelector('thead tr')?.textContent).not.toContain(
      'Model',
    );
  });
});
