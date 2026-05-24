/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App idea research playbook', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-idea-research-playbook');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('shows the recommended research playbook and stores it as an Agent Runtime input ref', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        agentRuntimeRuns: [],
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
    const ideaDetailTabs = await screen.findByRole('group', { name: 'Idea 详情标签' });
    await userEvent.click(within(ideaDetailTabs).getByRole('button', { name: 'AI 调研' }));

    const playbookPanel = await screen.findByRole('group', { name: '研究 Playbook' });
    expect(within(playbookPanel).getByText('商业可行性深评估')).toBeTruthy();
    expect(within(playbookPanel).getByText('市场格局研究')).toBeTruthy();
    expect(within(playbookPanel).getByText('假设生成')).toBeTruthy();
    expect(within(playbookPanel).getByText('证据综述')).toBeTruthy();
    expect(within(playbookPanel).getByText('数据源路由')).toBeTruthy();
    expect(within(playbookPanel).getByText(/TAM\/SAM\/SOM/)).toBeTruthy();

    await userEvent.click(await screen.findByRole('button', { name: '运行 Agent Runtime' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        agentRuntimeRuns?: Array<{ ideaId?: string; inputRefs: string[]; outputRefs: string[]; taskKind: string }>;
      };
      expect(saved.agentRuntimeRuns).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            ideaId: idea.id,
            inputRefs: expect.arrayContaining([
              `idea:${idea.id}`,
              'research-playbook:business-feasibility-deep-dive',
            ]),
            outputRefs: expect.arrayContaining([expect.stringMatching(/^idea-research-dossier:/)]),
            taskKind: 'idea_research',
          }),
        ]),
      );
    });
  });
});
