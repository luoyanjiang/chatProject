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

  it('surfaces audit source refs in the AI event drawer', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T08:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        auditEvents: [
          {
            id: 'audit-channel-command-research-source-refs',
            action: 'research_playbook_task.action_queued',
            actor: 'AI 风险审查员',
            targetId: 'action-research-task-channel-command-message-sales-1',
            targetType: 'ActionItem',
            summary: 'AI 风险审查员 将 Playbook 调研任务加入行动队列：频道调研：预算委员会反证',
            createdAt: '2026-05-25T08:10:00.000Z',
            metadata: {
              sourceRefs: [
                'channel:channel-sales',
                'channel-command:/research',
                'channel-message:message-sales-1',
              ],
            },
          },
        ],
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

    await userEvent.click(await screen.findByRole('button', { name: '打开 AI 事件' }));

    expect(await screen.findByLabelText('AI 事件面板')).toBeTruthy();
    expect(screen.getByText('channel-command:/research')).toBeTruthy();
    expect(screen.getByText('channel-message:message-sales-1')).toBeTruthy();
  });
});
