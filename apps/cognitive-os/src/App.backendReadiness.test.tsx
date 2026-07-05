/**
 * @vitest-environment jsdom
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './domain/mockApi';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json' },
    status,
  });

describe('App backend readiness panel', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-backend-readiness');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('loads backend readiness and shows connector checks in settings', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const requests: Array<{ method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      requests.push({ method: init?.method ?? 'GET', url });

      if (url.endsWith('/api/workspaces/ws-app-backend-readiness/snapshot')) {
        return jsonResponse(snapshot);
      }
      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }
      if (url.endsWith('/api/readiness')) {
        return jsonResponse({
          ok: true,
          service: 'cognitive-os-backend',
          checks: [
            { name: 'workspace_store', status: 'ready' },
            { name: 'jira_project_management_connector', status: 'configured' },
            { name: 'plane_project_management_connector', status: 'not_configured' },
          ],
        });
      }
      if (url.endsWith('/api/contracts/cognitive-os')) {
        return jsonResponse({
          capabilityContracts: [],
          endpointGroups: [{ endpoints: [], group: 'operations' }],
          generatedAt: '2026-05-21T12:00:00.000Z',
          schemaVersion: 'test',
        });
      }

      return jsonResponse([], 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: '打开更多工作区' }));
    const railMoreMenu = await screen.findByRole('menu', { name: '更多工作区入口' });
    await userEvent.click(within(railMoreMenu).getByRole('menuitem', { name: '设置' }));

    await waitFor(() => {
      expect(requests.some((request) => request.url.endsWith('/api/readiness'))).toBe(true);
    });
    expect(await screen.findByText(/Jira 项目管理/)).not.toBeNull();
    expect(screen.queryByText(/Plane 项目管理/)).not.toBeNull();
    expect(screen.queryAllByText(/configured/).length).toBeGreaterThan(0);
    expect(screen.queryAllByText(/not_configured/).length).toBeGreaterThan(0);
  });
});
