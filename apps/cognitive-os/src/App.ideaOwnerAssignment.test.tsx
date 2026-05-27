/**
 * @vitest-environment jsdom
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Idea owner assignment', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-idea-owner');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('lets a channel admin assign a human member as Idea owner from the Idea detail page', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = {
      ...snapshot.ideas.find((item) => item.id === 'idea-roi')!,
      ownerName: undefined,
      status: 'Raw Idea' as const,
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        ideas: [idea, ...snapshot.ideas.filter((item) => item.id !== idea.id)],
        uiState: {
          ...snapshot.uiState,
          activeView: 'ideas',
          selectedChannelId: 'channel-sales',
          selectedIdeaId: idea.id,
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('heading', { name: idea.title });
    await userEvent.selectOptions(await screen.findByLabelText('选择 Idea Owner'), 'member-product');
    await userEvent.click(await screen.findByRole('button', { name: '确认指派 Owner' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: Array<{ action: string; targetId: string }>;
        ideas?: Array<{ id: string; ownerName?: string; status: string }>;
        uiState?: { activeView?: string; selectedIdeaId?: string };
      };
      expect(saved.ideas?.find((item) => item.id === idea.id)).toMatchObject({
        ownerName: '产品经理',
        status: 'Researching',
      });
      expect(saved.auditEvents?.find((event) => event.action === 'idea.owner_assigned')).toMatchObject({
        targetId: idea.id,
      });
      expect(saved.uiState).toMatchObject({
        activeView: 'ideas',
        selectedIdeaId: idea.id,
      });
    });
  });
});
