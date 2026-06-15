/**
 * @vitest-environment jsdom
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './domain/mockApi';
import { buildSignalHubSearchAnswerReadModel } from './domain/signalHubSearchAnswerReadModel';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json' },
    status,
  });

describe('App backend SignalHub search answer', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-backend-search-answer');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('generates the global search answer through the backend endpoint with permission scope context', async () => {
    const baseSnapshot = createInitialCognitiveOsSnapshot('2026-06-15T10:00:00.000Z');
    const snapshot = {
      ...baseSnapshot,
      uiState: {
        ...baseSnapshot.uiState,
        activeView: 'search' as const,
        selectedChannelId: 'channel-sales',
      },
    };
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-backend-search-answer/snapshot')) {
        return jsonResponse(snapshot);
      }
      if (url.endsWith('/api/workspaces/ws-app-backend-search-answer/search/answer') && method === 'POST') {
        const request = body as {
          actorId?: string;
          query: string;
          selectedChannelId?: string;
          visibleChannelIds: string[];
        };
        const readModel = buildSignalHubSearchAnswerReadModel({
          actorId: request.actorId,
          effectiveVisibleChannelIds: request.visibleChannelIds,
          now: '2026-06-15T10:05:00.000Z',
          query: request.query,
          requestedVisibleChannelIds: request.visibleChannelIds,
          selectedChannelId: request.selectedChannelId,
          snapshot,
        });

        return jsonResponse({
          ...readModel,
          answer: {
            ...readModel.answer,
            summary: '后端权限感知回答：已按服务端权限索引裁剪，并返回可审计引用 trace。',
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
          generatedAt: '2026-06-15T10:00:00.000Z',
          schemaVersion: 'test',
        });
      }

      return jsonResponse({ error: 'not implemented in test' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    const searchWorkspace = await screen.findByRole('region', { name: 'SignalHub 全局搜索' });
    await userEvent.type(within(searchWorkspace).getByRole('searchbox', { name: '全局搜索输入' }), 'ROI');
    await userEvent.click(within(searchWorkspace).getByRole('button', { name: '生成带引用回答' }));

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.method === 'POST' &&
            request.url.endsWith('/api/workspaces/ws-app-backend-search-answer/search/answer'),
        ),
      ).toBe(true);
    });
    expect(requests.find((request) => request.url.endsWith('/search/answer'))?.body).toMatchObject({
      actorId: '我',
      query: 'ROI',
      selectedChannelId: 'channel-sales',
      visibleChannelIds: expect.arrayContaining(['channel-sales']),
    });
    expect(await within(searchWorkspace).findByText(/后端权限感知回答/)).toBeTruthy();
  });
});
