/**
 * @vitest-environment jsdom
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('App Daily Diff action promotion', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-daily-diff-action');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('promotes a channel Daily Diff suggestion into the channel action queue', async () => {
    const { default: App } = await import('./App');

    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: /生成 Daily Diff/ }));
    const promoteButtons = await screen.findAllByRole('button', { name: /转入行动队列/ });
    await userEvent.click(promoteButtons[0]);

    expect(await screen.findByRole('heading', { name: '行动建议' })).toBeTruthy();
    expect(await screen.findByText(/确认 Daily Diff：/)).toBeTruthy();
    expect(screen.getByText(/Suggested · P1 · L1/)).toBeTruthy();
  });
});
