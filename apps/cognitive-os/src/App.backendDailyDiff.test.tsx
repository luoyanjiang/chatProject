/**
 * @vitest-environment jsdom
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './domain/mockApi';
import type { AuditEvent, CognitiveDiff } from './domain/types';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json' },
    status,
  });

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

describe('App backend Daily Diff generation', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-backend-daily-diff');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('creates a channel Daily Diff through the backend and opens the diff panel', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const diff: CognitiveDiff = {
      id: 'diff-channel-sales-2026-05-21',
      channelId: 'channel-sales',
      confidence: 0.87,
      evidenceCount: 9,
      suggestedAction: '频道管理员确认该变化是否进入知识候选或 Idea 论证。',
      title: '中型客户转化讨论判断更新',
      type: 'Shifted',
    };
    const auditEvent: AuditEvent = {
      id: 'audit-diff-channel-sales-2026-05-21',
      action: 'cognitive_diff.created',
      actor: '销售负责人',
      createdAt: '2026-05-21T12:08:00.000Z',
      summary: '销售负责人 生成中型客户转化每日认知变化',
      targetId: diff.id,
      targetType: 'CognitiveDiff',
    };
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-backend-daily-diff/snapshot')) {
        return jsonResponse(snapshot);
      }
      if (url.endsWith('/api/workspaces/ws-app-backend-daily-diff/channels/channel-sales/daily-diffs') && method === 'POST') {
        return jsonResponse({
          auditEvent,
          diff,
          snapshot: {
            ...snapshot,
            auditEvents: [auditEvent, ...snapshot.auditEvents],
            cognitiveDiffs: [diff, ...snapshot.cognitiveDiffs],
            uiState: {
              ...snapshot.uiState,
              activeChannelSmartLink: 'diff',
            },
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
          generatedAt: '2026-05-21T12:00:00.000Z',
          schemaVersion: 'test',
        });
      }

      return jsonResponse({ error: 'not implemented in test' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);
    const rightRail = await openChannelOverviewRail();
    await userEvent.click(await within(rightRail).findByRole('button', { name: /生成 Daily Diff/ }));

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.method === 'POST' &&
            request.url.endsWith('/api/workspaces/ws-app-backend-daily-diff/channels/channel-sales/daily-diffs'),
        ),
      ).toBe(true);
    });
    expect(
      requests.find((request) => request.url.endsWith('/daily-diffs') && request.method === 'POST')?.body,
    ).toMatchObject({
      actorId: 'member-sales-owner',
    });
    expect(await within(rightRail).findByText('中型客户转化讨论判断更新')).toBeTruthy();
  });
});
