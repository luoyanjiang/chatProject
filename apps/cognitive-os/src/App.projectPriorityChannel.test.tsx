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
          activeView: 'channels',
          selectedChannelId: 'channel-project-management',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    expect(await screen.findByRole('button', { name: '需求优先级' })).toBeTruthy();
    const workbench = await screen.findByRole('region', { name: '需求优先级工作台' });
    const inspector = within(workbench).getByRole('complementary', { name: '需求优先级详情' });
    const scoreBefore = within(inspector).getByLabelText('当前优先级分数').textContent;
    const effortInput = within(inspector).getByRole('spinbutton', { name: 'Effort' });

    await user.clear(effortInput);
    await user.type(effortInput, '40');

    expect(within(inspector).getByLabelText('当前优先级分数').textContent).not.toBe(scoreBefore);
    expect(within(workbench).getByRole('button', { name: '矩阵选择项目：Enterprise onboarding signal loop' })).toBeTruthy();
    expect(within(workbench).getByRole('table', { name: '需求优先级表' }).querySelector('tbody tr')?.textContent).toContain(
      'Partner API billing bridge',
    );
  });
});
