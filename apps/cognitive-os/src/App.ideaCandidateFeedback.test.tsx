/**
 * @vitest-environment jsdom
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';
import type { IdeaCandidateFeedbackCounts } from './domain/channelInsights';

async function openChannelOverviewRail() {
  const existingRail = screen.queryByRole('complementary', { name: '频道上下文' });
  if (existingRail) {
    await userEvent.click(within(existingRail).getByRole('button', { name: '概览' }));
    return existingRail;
  }

  const toggleButtons = await screen.findAllByRole('button', { name: /打开频道侧栏|收起频道侧栏/ });
  const openButton =
    toggleButtons.find((button) => button.getAttribute('aria-label')?.includes('打开')) ?? toggleButtons[0];
  await userEvent.click(openButton);

  const rightRail = await screen.findByRole('complementary', { name: '频道上下文' });
  await userEvent.click(within(rightRail).getByRole('button', { name: '概览' }));
  return rightRail;
}

describe('App idea candidate feedback', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-candidate-feedback');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('persists idea candidate reactions as workspace feedback signals', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'channels',
          activeChannelSmartLink: 'ideas',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const rightRail = await openChannelOverviewRail();
    const upvoteButtons = await within(rightRail).findAllByRole('button', { name: /赞\s*0/ });
    await userEvent.click(upvoteButtons[0]);
    expect(await within(rightRail).findByRole('button', { name: /赞\s*1/ })).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelIdeaCandidateFeedbackCounts?: Record<string, IdeaCandidateFeedbackCounts>;
      };
      const feedback = Object.values(saved.channelIdeaCandidateFeedbackCounts ?? {})[0];
      expect(feedback).toMatchObject({
        downvote: 0,
        evidence: 0,
        question: 0,
        request_research: 0,
        upvote: 1,
      });
    });
  });
});
