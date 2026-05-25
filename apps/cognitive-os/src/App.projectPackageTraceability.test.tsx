/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App project package traceability', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-project-package-traceability');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('shows accepted Agent research artifact provenance in the project package source chain', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        ideas: snapshot.ideas.map((item) =>
          item.id === idea.id
            ? {
                ...item,
                evidence: [
                  ...item.evidence,
                  {
                    id: 'ev-agent-artifact-research-artifact-market',
                    label: '市场格局研究：行业化 ROI 证明材料已形成可复核的结构化结论。',
                    strength: 0.82,
                  },
                ],
                risks: [...item.risks, '风险等级 L1'],
              }
            : item,
        ),
        uiState: {
          ...snapshot.uiState,
          activeView: 'package',
          selectedChannelId: idea.sourceChannelId,
          selectedIdeaId: idea.id,
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    await screen.findByRole('heading', { name: 'ProjectInitiationPackage' });
    const sourcePanel = await screen.findByRole('heading', { name: '来源链路' });
    const sourceSection = sourcePanel.closest('.panel');

    expect(sourceSection).toBeTruthy();
    expect(within(sourceSection as HTMLElement).getByText('Agent 调研产物')).toBeTruthy();
    expect(within(sourceSection as HTMLElement).getByText('research-artifact-market')).toBeTruthy();
  });
});
