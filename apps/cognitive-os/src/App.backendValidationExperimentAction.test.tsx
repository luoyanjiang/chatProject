/**
 * @vitest-environment jsdom
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './domain/mockApi';
import type { ActionItem, AuditEvent } from './domain/types';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json' },
    status,
  });

const isCommandFallbackResourceMutationBatch = (request: { body?: unknown; url: string }) =>
  request.url.endsWith('/resource-mutations/run-batch') &&
  (request.body as { operation?: string } | undefined)?.operation !== '持久化 SignalHub 通知投递批次';

describe('App backend validation experiment action queue', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-backend-validation-experiment');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('queues a validation experiment action through the backend command endpoint', async () => {
    const baseSnapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const snapshot = {
      ...baseSnapshot,
      ideas: baseSnapshot.ideas.map((item) =>
        item.id === 'idea-roi' ? { ...item, sourceChannelId: 'channel-project-owned-cars' } : item,
      ),
      uiState: {
        ...baseSnapshot.uiState,
        selectedIdeaId: 'idea-roi',
        selectedChannelId: 'channel-project-owned-cars',
      },
    };
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const action: ActionItem = {
      id: 'action-experiment-validation-dossier-idea-roi-1',
      origin: {
        channelId: idea.sourceChannelId,
        dossierId: 'validation-dossier-idea-roi',
        experimentId: 'experiment-validation-dossier-idea-roi-1',
        hypothesisId: 'hyp-idea-roi-asm-2',
        ideaId: idea.id,
        label: `验证实验 · ${idea.title}`,
        sourceRefs: [
          'idea:idea-roi',
          'validation-dossier:validation-dossier-idea-roi',
          'validation-experiment:experiment-validation-dossier-idea-roi-1',
          'hypothesis:hyp-idea-roi-asm-2',
        ],
        type: 'ValidationExperiment',
      },
      priority: 'P1',
      riskLevel: 'L1',
      status: 'Suggested',
      title: '运行验证实验：验证假设：销售能稳定记录审批结果',
    };
    const auditEvent: AuditEvent = {
      id: 'audit-validation-experiment-action-queued-action-experiment-validation-dossier-idea-roi-1',
      action: 'validation_experiment.action_queued',
      actor: '销售负责人',
      createdAt: '2026-05-24T08:30:00.000Z',
      summary: '销售负责人 将验证实验加入行动队列：验证假设：销售能稳定记录审批结果',
      targetId: action.id,
      targetType: 'ActionItem',
    };
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-backend-validation-experiment/snapshot')) {
        return jsonResponse(snapshot);
      }
      if (
        url.endsWith('/api/workspaces/ws-app-backend-validation-experiment/commands/validation-experiment-action-queue') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent,
          effects: [],
          outboxItems: [],
          snapshot: {
            ...snapshot,
            actions: [action, ...snapshot.actions],
            auditEvents: [auditEvent, ...snapshot.auditEvents],
          },
        });
      }
      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }
      if (url.endsWith('/api/contracts/cognitive-os')) {
        return jsonResponse({
          capabilityContracts: [],
          endpointGroups: [],
          generatedAt: '2026-05-24T08:00:00.000Z',
          schemaVersion: 'test',
        });
      }

      return jsonResponse({ error: 'not implemented in test' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: '阶段' }));
    const stageMenu = await screen.findByRole('navigation', { name: '项目阶段' });
    await userEvent.click(within(stageMenu).getByRole('button', { name: 'Idea 池' }));
    const ideaDetailTabs = await screen.findByRole('group', { name: 'Idea 详情标签' });
    await userEvent.click(within(ideaDetailTabs).getByRole('button', { name: 'AI 调研' }));
    await userEvent.click(await screen.findByRole('button', { name: '加入行动队列' }));

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.method === 'POST' &&
            request.url.endsWith(
              '/api/workspaces/ws-app-backend-validation-experiment/commands/validation-experiment-action-queue',
            ),
        ),
      ).toBe(true);
    });
    expect(
      requests.find((request) => request.url.endsWith('/commands/validation-experiment-action-queue'))?.body,
    ).toMatchObject({
      actor: '销售负责人',
      ideaId: 'idea-roi',
      card: expect.objectContaining({
        id: 'experiment-validation-dossier-idea-roi-1',
        dossierId: 'validation-dossier-idea-roi',
        title: '验证假设：销售能稳定记录审批结果',
      }),
    });
    expect(requests.some(isCommandFallbackResourceMutationBatch)).toBe(false);
  });
});
