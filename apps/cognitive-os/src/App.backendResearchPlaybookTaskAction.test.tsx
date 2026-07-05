/**
 * @vitest-environment jsdom
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './domain/mockApi';
import { buildIdeaResearchDossier } from './domain/selectors';
import {
  buildResearchPlaybookExecutionPlan,
  buildResearchPlaybookTaskAction,
} from './domain/researchPlaybooks';
import type { AuditEvent } from './domain/types';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json' },
    status,
  });

const isCommandFallbackResourceMutationBatch = (request: { body?: unknown; url: string }) =>
  request.url.endsWith('/resource-mutations/run-batch') &&
  (request.body as { operation?: string } | undefined)?.operation !== '持久化 SignalHub 通知投递批次';

describe('App backend research playbook task queue', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-backend-research-task');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('queues a research playbook task through the backend command endpoint', async () => {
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
    const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
    const task = buildResearchPlaybookExecutionPlan({ dossier, idea }).tasks[0];
    const action = buildResearchPlaybookTaskAction({ idea, task });
    const auditEvent: AuditEvent = {
      id: `audit-research-playbook-task-action-queued-${action.id}`,
      action: 'research_playbook_task.action_queued',
      actor: 'AI 研究员',
      createdAt: '2026-05-24T08:40:00.000Z',
      summary: `AI 研究员 将 Playbook 调研任务加入行动队列：${task.title}`,
      targetId: action.id,
      targetType: 'ActionItem',
    };
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-backend-research-task/snapshot')) {
        return jsonResponse(snapshot);
      }
      if (
        url.endsWith('/api/workspaces/ws-app-backend-research-task/commands/research-playbook-task-action-queue') &&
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
    const taskPanel = await screen.findByRole('group', { name: 'Playbook 调研任务' });
    await userEvent.click(within(taskPanel).getAllByRole('button', { name: '加入调研队列' })[0]);

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.method === 'POST' &&
            request.url.endsWith(
              '/api/workspaces/ws-app-backend-research-task/commands/research-playbook-task-action-queue',
            ),
        ),
      ).toBe(true);
    });
    expect(
      requests.find((request) => request.url.endsWith('/commands/research-playbook-task-action-queue'))?.body,
    ).toMatchObject({
      actor: 'AI 研究员',
      ideaId: 'idea-roi',
      task: expect.objectContaining({
        id: task.id,
        playbookId: 'business-feasibility-deep-dive',
        skillId: 'market-landscape-research',
      }),
    });
    expect(requests.some(isCommandFallbackResourceMutationBatch)).toBe(false);
  });
});
