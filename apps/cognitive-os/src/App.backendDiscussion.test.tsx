/**
 * @vitest-environment jsdom
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './domain/mockApi';
import type { AgentRuntimeRun, AuditEvent, ChannelMessage } from './domain/types';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json' },
    status,
  });

describe('App backend channel discussion', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-backend-discussion');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('triggers backend AI discussion intervention after an @AI channel message is persisted', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const humanMessage: ChannelMessage = {
      id: 'message-channel-sales-human-backend',
      channelId: 'channel-sales',
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      content: '@AI 请把这里的 champion、预算委员会和 ROI 证明链路提炼出来。',
      createdAt: '2026-05-21T12:05:00.000Z',
      kind: 'message',
    };
    const messageAuditEvent: AuditEvent = {
      id: 'audit-message-channel-sales-human-backend',
      action: 'channel.message_sent',
      actor: '销售负责人',
      createdAt: '2026-05-21T12:05:00.000Z',
      summary: '销售负责人 在 中型客户转化 发送频道消息',
      targetId: humanMessage.id,
      targetType: 'ChannelMessage',
    };
    const agentMessage: ChannelMessage = {
      id: 'message-channel-sales-agent-backend',
      channelId: 'channel-sales',
      authorId: 'member-ai-facilitator',
      authorKind: 'ai',
      authorName: 'AI 讨论主持',
      authorRole: '讨论主持',
      content: '我捕捉到一个可继续验证的关联：角色、证据语言和决策场景之间存在组合模式。',
      createdAt: '2026-05-21T12:05:02.000Z',
      kind: 'ai_insight',
    };
    const agentAuditEvent: AuditEvent = {
      id: 'audit-agent-discussion-backend',
      action: 'agent_runtime.discussion_intervention',
      actor: 'AI 讨论主持',
      createdAt: '2026-05-21T12:05:02.000Z',
      summary: 'AI 讨论主持主动加入频道讨论：中型客户转化',
      targetId: 'channel-sales',
      targetType: 'Channel',
    };
    const agentRun: AgentRuntimeRun = {
      id: 'agent-run-discussion_intervention-channel-sales-2026-05-21T12-05-02-000Z',
      taskKind: 'discussion_intervention',
      actor: 'AI 讨论主持',
      status: 'succeeded',
      startedAt: '2026-05-21T12:05:02.000Z',
      completedAt: '2026-05-21T12:05:02.000Z',
      channelId: 'channel-sales',
      inputRefs: ['channel:channel-sales'],
      outputRefs: [agentMessage.id],
      auditEventId: agentAuditEvent.id,
      riskLevel: 'L1',
      approvalStatus: 'not_required',
    };
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-backend-discussion/snapshot')) {
        return jsonResponse(snapshot);
      }
      if (url.endsWith('/api/workspaces/ws-app-backend-discussion/channels/channel-sales/messages') && method === 'POST') {
        return jsonResponse({
          auditEvent: messageAuditEvent,
          message: humanMessage,
          snapshot: {
            ...snapshot,
            auditEvents: [messageAuditEvent, ...snapshot.auditEvents],
            channelMessages: [humanMessage, ...snapshot.channelMessages],
          },
        });
      }
      if (url.endsWith('/api/workspaces/ws-app-backend-discussion/agent-runtime/run') && method === 'POST') {
        return jsonResponse({
          agentRun,
          auditEvent: agentAuditEvent,
          createdMessages: [agentMessage],
          snapshot: {
            ...snapshot,
            agentRuntimeRuns: [agentRun, ...snapshot.agentRuntimeRuns],
            auditEvents: [agentAuditEvent, messageAuditEvent, ...snapshot.auditEvents],
            channelMessages: [agentMessage, humanMessage, ...snapshot.channelMessages],
          },
        });
      }
      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }
      if (url.endsWith('/api/contracts/cognitive-os')) {
        return jsonResponse({ capabilityContracts: [], endpointGroups: [], generatedAt: '2026-05-21T12:00:00.000Z', schemaVersion: 'test' });
      }

      return jsonResponse({ error: 'not implemented in test' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);
    await userEvent.type(
      await screen.findByLabelText('频道消息输入'),
      '@AI 请把这里的 champion、预算委员会和 ROI 证明链路提炼出来。',
    );
    await userEvent.click(screen.getByRole('button', { name: /发送/ }));

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.method === 'POST' &&
            request.url.endsWith('/api/workspaces/ws-app-backend-discussion/agent-runtime/run') &&
            request.body &&
            (request.body as { kind?: string }).kind === 'discussion_intervention',
        ),
      ).toBe(true);
    });
    expect(
      requests.find((request) => request.url.endsWith('/agent-runtime/run') && request.method === 'POST')?.body,
    ).toMatchObject({
      actor: 'AI 专家同事',
      channelId: 'channel-sales',
      kind: 'discussion_intervention',
    });
  });
});
