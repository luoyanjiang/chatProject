/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Idea research runtime', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-idea-research-runtime');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('persists a local AgentRuntimeRun when AI research is started from Idea detail', async () => {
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
    await userEvent.click(await screen.findByRole('button', { name: 'AI 辅助调研' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        agentRuntimeRuns?: Array<{
          ideaId?: string;
          inputRefs: string[];
          outputRefs: string[];
          outputSummary?: string;
          researchArtifacts?: Array<{
            confidence: number;
            evidenceRefs: string[];
            findings: string[];
            nextActions: string[];
            riskSignals: string[];
            title: string;
          }>;
          status: string;
          taskKind: string;
        }>;
      };
      expect(saved.agentRuntimeRuns).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            ideaId: idea.id,
            inputRefs: expect.arrayContaining([`idea:${idea.id}`]),
            outputRefs: expect.arrayContaining([expect.stringMatching(/^idea-research-dossier:/)]),
            outputSummary: expect.stringContaining(idea.title),
            researchArtifacts: [
              expect.objectContaining({
                confidence: expect.any(Number),
                evidenceRefs: expect.arrayContaining([
                  `idea:${idea.id}`,
                  `evidence:${idea.evidence[0].id}`,
                  `knowledge:${idea.knowledgeLinks[0]}`,
                ]),
                findings: expect.arrayContaining([expect.stringContaining(idea.title)]),
                nextActions: expect.arrayContaining([expect.stringContaining('人工复核')]),
                riskSignals: expect.arrayContaining([expect.stringContaining('风险')]),
                title: `可行性调研：${idea.title}`,
              }),
            ],
            status: 'succeeded',
            taskKind: 'idea_research',
          }),
        ]),
      );
    });
  });

  it('marks the validation dossier as confirmed after a human confirms AI research', async () => {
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

    const { unmount } = render(<App />);
    await screen.findByRole('heading', { name: idea.title });
    const ideaDetailTabs = await screen.findByRole('group', { name: 'Idea 详情标签' });
    await userEvent.click(within(ideaDetailTabs).getByRole('button', { name: 'AI 调研' }));
    await screen.findByText('ready_for_review');
    expect(screen.getAllByRole('button', { name: '确认调研论证' })).toHaveLength(1);

    await userEvent.click(await screen.findByRole('button', { name: '确认验证档案' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        ideaResearchDossierStatuses?: Record<string, string>;
        ideas?: Array<{ id: string; status: string }>;
      };
      expect(Object.values(saved.ideaResearchDossierStatuses ?? {})).toContain('completed');
      expect(saved.ideas?.find((item) => item.id === idea.id)?.status).toBe('Needs Experiment');
    });

    const savedAfterConfirmation = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...savedAfterConfirmation,
        uiState: {
          ...savedAfterConfirmation.uiState,
          activeView: 'ideas',
          selectedChannelId: idea.sourceChannelId,
          selectedIdeaId: idea.id,
        },
      }),
    );
    unmount();
    render(<App />);
    await screen.findByRole('heading', { name: idea.title });
    const restoredIdeaDetailTabs = await screen.findByRole('group', { name: 'Idea 详情标签' });
    await userEvent.click(within(restoredIdeaDetailTabs).getByRole('button', { name: 'AI 调研' }));
    expect(await screen.findByText('confirmed')).toBeTruthy();
  });

  it('shows validation dossier source refs in the AI research tab', async () => {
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
    const ideaDetailTabs = await screen.findByRole('group', { name: 'Idea 详情标签' });
    await userEvent.click(within(ideaDetailTabs).getByRole('button', { name: 'AI 调研' }));

    expect(await screen.findByText('来源 idea:idea-roi · evidence:ev-1')).toBeTruthy();
    expect(await screen.findByText('来源 idea:idea-roi · risk:idea-roi:1')).toBeTruthy();
  });

  it('queues a validation experiment card as an action item', async () => {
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
    const ideaDetailTabs = await screen.findByRole('group', { name: 'Idea 详情标签' });
    await userEvent.click(within(ideaDetailTabs).getByRole('button', { name: 'AI 调研' }));

    await userEvent.click((await screen.findAllByRole('button', { name: '加入行动队列' }))[0]);

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        actions?: Array<{
          id: string;
          origin?: { ideaId?: string; label?: string; sourceRefs?: string[]; type?: string };
          priority: string;
          riskLevel: string;
          status: string;
          title: string;
        }>;
        auditEvents?: Array<{ action: string; targetType: string }>;
      };
      expect(saved.actions).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'action-experiment-validation-dossier-idea-roi-1',
            origin: expect.objectContaining({
              ideaId: 'idea-roi',
              label: expect.stringContaining(idea.title),
              sourceRefs: expect.arrayContaining(['idea:idea-roi', 'validation-dossier:validation-dossier-idea-roi']),
              type: 'ValidationExperiment',
            }),
            priority: 'P1',
            riskLevel: 'L1',
            status: 'Suggested',
            title: expect.stringContaining('运行验证实验：'),
          }),
        ]),
      );
      expect(saved.auditEvents).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            action: 'validation_experiment.action_queued',
            targetType: 'ActionItem',
          }),
        ]),
      );
    });
  });
});
