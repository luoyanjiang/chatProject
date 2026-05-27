/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App review knowledge intake', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-review-knowledge-intake');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('submits the review knowledge intake package to the knowledge gateway', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        knowledgeInteractionRecords: [],
        uiState: {
          ...snapshot.uiState,
          activeView: 'review',
          selectedChannelId: idea.sourceChannelId,
          selectedIdeaId: idea.id,
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('heading', { name: '复盘学习' });
    await userEvent.click(await screen.findByRole('button', { name: '同步复盘知识包' }));

    expect(await screen.findByRole('heading', { name: '知识素材网关' })).toBeTruthy();
    expect(await screen.findByText(/复盘知识包/)).toBeTruthy();
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: Array<{ action: string }>;
        knowledgeInteractionRecords?: Array<{
          direction: string;
          knowledgeBaseRef?: string;
          sourceRefs: string[];
          status: string;
          summary: string;
        }>;
        workflowOutboxItems?: Array<{ kind: string; sourceType: string }>;
      };

      expect(saved.knowledgeInteractionRecords).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            direction: 'cognitive_os_to_knowledge',
            knowledgeBaseRef: 'Knowledge OS',
            sourceRefs: expect.arrayContaining([expect.stringMatching(/^review-knowledge-intake:/)]),
            status: 'proposed',
            summary: expect.stringContaining('复盘知识包'),
          }),
        ]),
      );
      expect(saved.workflowOutboxItems).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: 'knowledge_sync',
            sourceType: 'KnowledgeInteractionRecord',
          }),
        ]),
      );
      expect(saved.auditEvents).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            action: 'review_knowledge_intake.sync_requested',
          }),
        ]),
      );
    });
  });
});
