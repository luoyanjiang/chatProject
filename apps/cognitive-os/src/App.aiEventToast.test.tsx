/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App AI event toast', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-ai-event-toast');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('shows AI events as a non-blocking toast until the user opens the drawer', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T08:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        auditEvents: [],
        uiState: {
          ...snapshot.uiState,
          activeView: 'ideas',
          selectedChannelId: 'channel-sales',
          selectedIdeaId: 'idea-roi',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: 'AI 辅助调研' }));

    const toast = await screen.findByRole('button', { name: '打开 AI 事件通知' });
    expect(toast.textContent).toContain('AI 调研论证');
    expect(screen.queryByLabelText('AI 事件面板')).toBeNull();

    await userEvent.click(toast);

    expect(await screen.findByLabelText('AI 事件面板')).toBeTruthy();
    expect(screen.getByText('AI 专家同事')).toBeTruthy();
  });
});
