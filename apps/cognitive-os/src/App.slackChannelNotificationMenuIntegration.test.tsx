/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
    },
  });

describe('App Slack channel notification menu integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-channel-notification-menu-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens channel notification preferences with mute and frequency choices', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-10T15:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'discussion',
          activeView: 'channels',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '通知提醒' }));
    const notificationMenu = await screen.findByRole('region', { name: 'Slack 式频道通知菜单' });
    expect(within(notificationMenu).getByText(/为此频道开启通知后/)).toBeTruthy();
    expect(within(notificationMenu).getByRole('button', { name: '所有新消息' })).toBeTruthy();
    expect(within(notificationMenu).getByRole('button', { name: '仅提及和关键词' })).toBeTruthy();
    expect(within(notificationMenu).getByRole('button', { name: '静音此频道' })).toBeTruthy();

    await userEvent.click(within(notificationMenu).getByRole('button', { name: '仅提及和关键词' }));
    expect(within(notificationMenu).getByText('已保存频道通知偏好：仅提及和关键词。')).toBeTruthy();

    await userEvent.click(within(notificationMenu).getByRole('button', { name: '静音此频道' }));
    expect(within(notificationMenu).getByText('已保存频道通知偏好：静音此频道。')).toBeTruthy();

    await userEvent.click(within(notificationMenu).getByRole('button', { name: '关闭频道通知菜单' }));
    expect(screen.queryByRole('region', { name: 'Slack 式频道通知菜单' })).toBeNull();
  }, 10000);

  it('persists channel notification preference changes through the backend command API', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-channel-notification-persistence');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T11:00:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-channel-notification-persistence/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeChannelTab: 'discussion',
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith(
          '/api/workspaces/ws-app-slack-channel-notification-persistence/channels/channel-sales/notification-preference',
        ) &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            action: 'channel.notification_preference_updated',
            id: 'audit-channel-notification-mentions',
          },
          preference: {
            ...snapshot.userChannelPreferences['channel-sales'],
            channelId: 'channel-sales',
            notificationLevel: 'mentions',
          },
          snapshot: {
            ...snapshot,
            userChannelPreferences: {
              ...snapshot.userChannelPreferences,
              'channel-sales': {
                ...snapshot.userChannelPreferences['channel-sales'],
                channelId: 'channel-sales',
                notificationLevel: 'mentions',
              },
            },
          },
        });
      }

      if (
        url.endsWith(
          '/api/workspaces/ws-app-slack-channel-notification-persistence/resource-mutations/run-batch',
        ) &&
        method === 'POST'
      ) {
        const batch = body as {
          id: string;
          idempotencyKey: string;
          operation: string;
          startedAt?: string;
          steps: Array<{
            id: string;
            operation: 'delete' | 'patch' | 'upsert';
            resourceId?: string;
            tableName: string;
          }>;
        };

        return jsonResponse({
          receipt: {
            id: batch.id,
            idempotencyKey: batch.idempotencyKey,
            operation: batch.operation,
            status: 'succeeded',
            startedAt: batch.startedAt ?? '2026-06-14T11:00:00.000Z',
            completedAt: batch.startedAt ?? '2026-06-14T11:00:00.000Z',
            succeededCount: batch.steps.length,
            failedCount: 0,
            skippedCount: 0,
            steps: batch.steps.map((step) => ({
              id: step.id,
              operation: step.operation,
              resourceId: step.resourceId,
              tableName: step.tableName,
              status: 'succeeded',
              completedAt: batch.startedAt ?? '2026-06-14T11:00:00.000Z',
            })),
          },
        });
      }

      if (url.endsWith('/api/health') || url.endsWith('/api/readiness')) {
        return jsonResponse({ ok: true });
      }

      return jsonResponse(snapshot);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '通知提醒' }));
    const notificationMenu = await screen.findByRole('region', { name: 'Slack 式频道通知菜单' });
    await userEvent.clear(within(notificationMenu).getByLabelText('通知关键词'));
    await userEvent.type(within(notificationMenu).getByLabelText('通知关键词'), 'ROI\n预算委员会');
    await userEvent.click(within(notificationMenu).getByRole('button', { name: '仅提及和关键词' }));

    expect(
      requests.find((request) => request.url.endsWith('/channels/channel-sales/notification-preference')),
    ).toMatchObject({
      method: 'POST',
      body: {
        actorId: 'member-sales-owner',
        notificationKeywords: ['ROI', '预算委员会'],
        notificationLevel: 'mentions',
      },
    });
    expect(await within(notificationMenu).findByText('已保存频道通知偏好：仅提及和关键词；2 个关键词。')).toBeTruthy();
  }, 10000);
});
