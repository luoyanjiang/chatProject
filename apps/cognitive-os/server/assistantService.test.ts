import { describe, expect, it, vi } from 'vitest';
import { MemoryAssistantConversationStore } from './assistantConversationStore';
import {
  type AssistantServiceConfig,
  handleAssistantApiRequest,
  matchAssistantStreamExecutionId,
  personalChannelId,
} from './assistantService';

type FetchImpl = (url: string | URL, init?: RequestInit) => Promise<Response>;

const jsonUpstream = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const mockFetch = (impl: FetchImpl) => vi.fn(impl);

const config = (
  fetchFn: ReturnType<typeof mockFetch>,
  store?: MemoryAssistantConversationStore,
): AssistantServiceConfig => ({
  agentHubApiUrl: 'http://agenthub.test',
  agentHubServiceJwt: 'svc-jwt',
  fetchFn: fetchFn as unknown as typeof fetch,
  store,
});

const actorHeader = (actor: string) => ({ 'x-cognitive-os-actor': actor });

describe('assistantService — stream route matcher', () => {
  it('匹配 GET /api/assistant/executions/:id/stream 并解出 executionId', () => {
    expect(matchAssistantStreamExecutionId('GET', '/api/assistant/executions/exec-123/stream')).toBe('exec-123');
  });

  it('非 GET / 非 stream 路径返回 null', () => {
    expect(matchAssistantStreamExecutionId('POST', '/api/assistant/executions/exec-123/stream')).toBeNull();
    expect(matchAssistantStreamExecutionId('GET', '/api/assistant/executions/exec-123')).toBeNull();
    expect(matchAssistantStreamExecutionId('GET', '/api/workspaces/x/snapshot')).toBeNull();
  });
});

describe('assistantService — 非 /api/assistant 路由透传', () => {
  it('返回 null，让 service.handle 接管', async () => {
    const fetchFn = mockFetch(async () => jsonUpstream({}));
    const res = await handleAssistantApiRequest(
      new Request('http://localhost/api/workspaces/x/snapshot'),
      config(fetchFn),
    );
    expect(res).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe('assistantService — GET /agents', () => {
  it('带 Bearer 代理 AgentHub /api/agents 并透传响应', async () => {
    const fetchFn = mockFetch(async () => jsonUpstream({ items: [{ id: 'a1', name: '演示助手' }] }));
    const res = await handleAssistantApiRequest(new Request('http://localhost/api/assistant/agents'), config(fetchFn));
    expect(res?.status).toBe(200);
    expect(await res?.json()).toEqual({ items: [{ id: 'a1', name: '演示助手' }] });
    const [url, init] = fetchFn.mock.calls[0];
    expect(String(url)).toBe('http://agenthub.test/api/agents?page=1&pageSize=100');
    expect(init?.headers).toMatchObject({ authorization: 'Bearer svc-jwt' });
  });

  it('未配置 base 时返回 503（不可用）', async () => {
    const res = await handleAssistantApiRequest(new Request('http://localhost/api/assistant/agents'), {
      fetchFn: mockFetch(async () => jsonUpstream({})) as unknown as typeof fetch,
    });
    expect(res?.status).toBe(503);
  });
});

describe('assistantService — POST /executions', () => {
  it('注入 actor → 个人频道/会话键，并塑形 input{message,history}', async () => {
    const fetchFn = mockFetch(async () => jsonUpstream({ executionId: 'exec-9' }));
    const req = new Request('http://localhost/api/assistant/executions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-cognitive-os-actor': 'alice' },
      body: JSON.stringify({
        agentId: 'agent-1',
        message: '你好',
        conversationId: 'conv-abc',
        history: [
          { role: 'user', content: '上一句' },
          { role: 'assistant', content: '上一答' },
          { role: 'system', content: '应被过滤' },
          { bogus: true },
        ],
      }),
    });
    const store = new MemoryAssistantConversationStore();
    const res = await handleAssistantApiRequest(req, config(fetchFn, store));
    expect(res?.status).toBe(200);
    expect(await res?.json()).toEqual({ executionId: 'exec-9', conversationId: 'conv-abc' });

    // 落库：会话被创建、用户消息入库（按 actor 隔离）
    const conversations = await store.listConversations('alice');
    expect(conversations.map((c) => c.id)).toEqual(['conv-abc']);
    expect(conversations[0].title).toBe('你好');
    const messages = await store.listMessages('alice', 'conv-abc');
    expect(messages.map((m) => ({ role: m.role, content: m.content }))).toEqual([{ role: 'user', content: '你好' }]);

    const [url, init] = fetchFn.mock.calls[0];
    expect(String(url)).toBe('http://agenthub.test/api/executions');
    const sent = JSON.parse(init?.body as string);
    expect(sent).toEqual({
      agentId: 'agent-1',
      channelId: personalChannelId('alice'),
      threadId: 'conv-abc',
      input: {
        message: '你好',
        history: [
          { role: 'user', content: '上一句' },
          { role: 'assistant', content: '上一答' },
        ],
      },
    });
    expect(init?.headers).toMatchObject({ authorization: 'Bearer svc-jwt' });
  });

  it('无 actor header 时退化为 anonymous（fail-safe，隔离键仍成立）', async () => {
    const fetchFn = mockFetch(async () => jsonUpstream({ executionId: 'x' }));
    const req = new Request('http://localhost/api/assistant/executions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ agentId: 'a', message: 'hi' }),
    });
    const res = await handleAssistantApiRequest(req, config(fetchFn));
    expect(await res?.json()).toMatchObject({ executionId: 'x' });
    const sent = JSON.parse(fetchFn.mock.calls[0][1]?.body as string);
    expect(sent.channelId).toBe(personalChannelId('anonymous'));
    expect(sent.threadId).toBe('conv:anonymous');
  });

  it('缺 message 返回 400，不发起上游调用', async () => {
    const fetchFn = mockFetch(async () => jsonUpstream({}));
    const req = new Request('http://localhost/api/assistant/executions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ agentId: 'a' }),
    });
    const res = await handleAssistantApiRequest(req, config(fetchFn));
    expect(res?.status).toBe(400);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('缺 agentId（仅 message）走自动意图路由：带 autoRoute、不带 agentId 发起上游（UI-11）', async () => {
    const fetchFn = mockFetch(async () => jsonUpstream({ executionId: 'auto-1' }));
    const req = new Request('http://localhost/api/assistant/executions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: '只有消息' }),
    });
    const res = await handleAssistantApiRequest(req, config(fetchFn));
    expect(res?.status).toBe(200);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const sent = JSON.parse(fetchFn.mock.calls[0][1]?.body as string);
    // agentId 省略，交由 AgentHub 意图路由；本仓只按该形态发起（autoRoute 标记）。
    expect(sent.autoRoute).toBe(true);
    expect(sent.agentId).toBeUndefined();
    expect(sent.input.message).toBe('只有消息');
  });
});

describe('assistantService — GET /executions/:id (兜底)', () => {
  it('代理最终结果', async () => {
    const fetchFn = mockFetch(async () => jsonUpstream({ output: { content: '最终答案' } }));
    const res = await handleAssistantApiRequest(
      new Request('http://localhost/api/assistant/executions/exec-9'),
      config(fetchFn),
    );
    expect(res?.status).toBe(200);
    expect(await res?.json()).toEqual({ output: { content: '最终答案' } });
    expect(String(fetchFn.mock.calls[0][0])).toBe('http://agenthub.test/api/executions/exec-9');
  });
});

describe('assistantService — 会话 CRUD（P1，不触发上游）', () => {
  const noFetch = () => mockFetch(async () => jsonUpstream({}));

  it('GET /conversations 按 actor 隔离列出', async () => {
    const store = new MemoryAssistantConversationStore();
    await store.ensureConversation('alice', 'c1', { title: 'A 的会话' });
    await store.ensureConversation('bob', 'c2', { title: 'B 的会话' });
    const res = await handleAssistantApiRequest(
      new Request('http://localhost/api/assistant/conversations', { headers: actorHeader('alice') }),
      config(noFetch(), store),
    );
    const body = (await res?.json()) as { items: { id: string }[] };
    expect(body.items.map((c) => c.id)).toEqual(['c1']);
  });

  it('GET /conversations/:id/messages 返回历史', async () => {
    const store = new MemoryAssistantConversationStore();
    await store.ensureConversation('alice', 'c1', { title: 't' });
    await store.appendMessage('alice', { conversationId: 'c1', role: 'user', content: '问' });
    await store.appendMessage('alice', { conversationId: 'c1', role: 'assistant', content: '答' });
    const res = await handleAssistantApiRequest(
      new Request('http://localhost/api/assistant/conversations/c1/messages', { headers: actorHeader('alice') }),
      config(noFetch(), store),
    );
    const body = (await res?.json()) as { items: { role: string; content: string }[] };
    expect(body.items.map((m) => `${m.role}:${m.content}`)).toEqual(['user:问', 'assistant:答']);
  });

  it('PATCH /conversations/:id 重命名与归档', async () => {
    const store = new MemoryAssistantConversationStore();
    await store.ensureConversation('alice', 'c1', { title: '旧' });
    const renameRes = await handleAssistantApiRequest(
      new Request('http://localhost/api/assistant/conversations/c1', {
        method: 'PATCH',
        headers: { ...actorHeader('alice'), 'content-type': 'application/json' },
        body: JSON.stringify({ title: '新', archived: true }),
      }),
      config(noFetch(), store),
    );
    expect((await renameRes?.json()) as { title: string; archived: boolean }).toMatchObject({ title: '新', archived: true });
    expect(await store.listConversations('alice')).toHaveLength(0); // 归档后默认隐藏
  });

  it('DELETE /conversations/:id 删除', async () => {
    const store = new MemoryAssistantConversationStore();
    await store.ensureConversation('alice', 'c1', { title: 't' });
    const res = await handleAssistantApiRequest(
      new Request('http://localhost/api/assistant/conversations/c1', { method: 'DELETE', headers: actorHeader('alice') }),
      config(noFetch(), store),
    );
    expect(res?.status).toBe(200);
    expect(await store.getConversation('alice', 'c1')).toBeNull();
  });

  it('PATCH 不存在会话返回 404', async () => {
    const store = new MemoryAssistantConversationStore();
    const res = await handleAssistantApiRequest(
      new Request('http://localhost/api/assistant/conversations/ghost', {
        method: 'PATCH',
        headers: { ...actorHeader('alice'), 'content-type': 'application/json' },
        body: JSON.stringify({ title: 'x' }),
      }),
      config(noFetch(), store),
    );
    expect(res?.status).toBe(404);
  });
});
