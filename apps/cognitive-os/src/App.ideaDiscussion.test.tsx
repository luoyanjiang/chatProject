/**
 * @vitest-environment jsdom
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Idea discussion', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-idea-discussion');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('persists Idea detail IM messages into the source channel with Idea trace', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'ideas',
          selectedChannelId: idea.sourceChannelId,
          selectedIdeaId: idea.id,
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('heading', { name: idea.title });
    await userEvent.click(screen.getAllByRole('button', { name: '讨论' }).at(-1)!);
    await userEvent.type(await screen.findByLabelText('Idea 讨论输入'), '预算委员会需要看到行业样本和反例边界');
    await userEvent.click(await screen.findByRole('button', { name: '发送 Idea 讨论' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: Array<{ channelId: string; content: string }>;
      };
      expect(saved.channelMessages).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            channelId: idea.sourceChannelId,
            content: `[Idea:${idea.id}] 预算委员会需要看到行业样本和反例边界`,
          }),
        ]),
      );
    });
    expect(await screen.findByText(`[Idea:${idea.id}] 预算委员会需要看到行业样本和反例边界`)).toBeTruthy();
  });
});
