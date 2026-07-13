import type { ServerResponse } from 'node:http';
import {
  type AssistantConversationStore,
  type AssistantMessageRole,
  deriveConversationTitle,
} from './assistantConversationStore';
import { readEnterpriseRequestIdentity } from './requestIdentity';

/**
 * 个人工作区 AI 助理 BFF（SignalHub → AgentHub 同步对话通道）。
 *
 * 定位：现有 nexaosWebhooks 那条是「异步频道卡片」通道（execution.replied → ai_insight）；
 * 本文件补的是「同步、流式、多轮」的对话通道，长在个人工作区之下、属于当前 actor 的私有会话。
 *
 * 路由（均以 /api/assistant 打头，不与 workspace/webhook 路由冲突）：
 *   GET  /api/assistant/agents                    列出可对话 Agent（代理 AgentHub /api/agents）
 *   POST /api/assistant/executions                触发执行（注入 actor → 个人频道/会话键）
 *   GET  /api/assistant/executions/:id            取最终结果（前端流式兜底）
 *   GET  /api/assistant/executions/:id/stream     SSE 流式反代（由 nodeServer 原始管道处理，见 pipeAssistantExecutionStream）
 *
 * 身份（SSO 接缝）：一律经 readEnterpriseRequestIdentity 解析 actor —— 当前读
 * x-cognitive-os-actor；三端统一 SSO 后，同一函数改读 x-cognitive-os-verified-jwt-claims.sub
 * 即自动切换，本文件零改动。传输凭证复用已有的 AGENTHUB_SERVICE_JWT（service-to-service），
 * 真正的 per-user 隔离由 channelId/threadId 携带 actor 保证（AgentHub 侧 (channelId, threadId)
 * 为会话键），SSO 落地后再把 AgentHub 执行主体收敛到真实用户。
 */

const ASSISTANT_PREFIX = '/api/assistant';
const STREAM_PATH_RE = /^\/api\/assistant\/executions\/([^/]+)\/stream$/;
const RESULT_PATH_RE = /^\/api\/assistant\/executions\/([^/]+)$/;

export interface AssistantServiceConfig {
  /** AgentHub API 基址（AGENTHUB_API_URL ?? AGENTHUB_URL）。缺失则助理不可用（503）。 */
  agentHubApiUrl?: string;
  /** service-to-service Bearer（AGENTHUB_SERVICE_JWT）。 */
  agentHubServiceJwt?: string;
  /** 会话/消息持久化仓（P1）。nodeServer 注入 postgres 实现或 memory 兜底；缺失则不落库（P0 行为）。 */
  store?: AssistantConversationStore;
  /** 注入点：单测替身。 */
  fetchFn?: typeof fetch;
}

interface HistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

const jsonResponse = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const unavailable = (): Response =>
  jsonResponse(503, {
    error: 'assistant_unavailable',
    message: '助理服务暂不可用：未配置 AgentHub 接入（AGENTHUB_API_URL / AGENTHUB_SERVICE_JWT）。',
  });

/** 个人频道键：让 AgentHub 的 (channelId, threadId) 会话键按 actor 天然隔离。 */
export const personalChannelId = (actor: string): string => `signalhub-personal:${actor}`;

const resolveActor = (request: Request, body: unknown): string => {
  try {
    return readEnterpriseRequestIdentity(request, body).actor ?? 'anonymous';
  } catch {
    // 身份解析失败不阻断个人对话（fail-safe）：退化为匿名，隔离仍按该键成立。
    return 'anonymous';
  }
};

const authHeaders = (config: AssistantServiceConfig): Record<string, string> => {
  const headers: Record<string, string> = {};
  const jwt = config.agentHubServiceJwt ?? process.env.AGENTHUB_SERVICE_JWT;
  if (jwt) {
    headers.authorization = `Bearer ${jwt}`;
  }
  return headers;
};

const sanitizeHistory = (value: unknown): HistoryTurn[] => {
  if (!Array.isArray(value)) {
    return [];
  }
  const turns: HistoryTurn[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const role = (item as Record<string, unknown>).role;
    const content = (item as Record<string, unknown>).content;
    if ((role === 'user' || role === 'assistant') && typeof content === 'string') {
      turns.push({ role, content });
    }
  }
  return turns;
};

/** nodeServer 用它在缓冲路径之前识别 SSE 流式请求；命中返回 executionId，否则 null。 */
export const matchAssistantStreamExecutionId = (method: string | undefined, pathname: string): string | null => {
  if (method !== 'GET') {
    return null;
  }
  const match = STREAM_PATH_RE.exec(pathname);
  return match ? decodeURIComponent(match[1]) : null;
};

/**
 * JSON 路由处理器：命中 /api/assistant/* 的非流式路由返回 Response（交回 nodeServer 走
 * 统一的 CORS + 发送路径）；非本模块路由返回 null（透传给后续 service.handle）。
 */
export async function handleAssistantApiRequest(
  request: Request,
  config: AssistantServiceConfig,
): Promise<Response | null> {
  const url = new URL(request.url);
  const { pathname } = url;
  if (!pathname.startsWith(ASSISTANT_PREFIX)) {
    return null;
  }

  const fetchFn = config.fetchFn ?? fetch;
  const base = config.agentHubApiUrl ?? process.env.AGENTHUB_API_URL ?? process.env.AGENTHUB_URL;

  // 列出可对话 Agent
  if (pathname === `${ASSISTANT_PREFIX}/agents` && request.method === 'GET') {
    if (!base) {
      return unavailable();
    }
    try {
      const upstream = await fetchFn(`${base}/api/agents?page=1&pageSize=100`, {
        headers: authHeaders(config),
      });
      const payload = await upstream.text();
      return new Response(payload, {
        status: upstream.status,
        headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' },
      });
    } catch (error) {
      console.error('[assistant] list agents failed', error);
      return unavailable();
    }
  }

  // 会话列表（个人、按 actor 隔离）
  if (pathname === `${ASSISTANT_PREFIX}/conversations` && request.method === 'GET') {
    if (!config.store) {
      return jsonResponse(200, { items: [] });
    }
    const actor = resolveActor(request, {});
    const includeArchived = url.searchParams.get('includeArchived') === '1' || url.searchParams.get('includeArchived') === 'true';
    const items = await config.store.listConversations(actor, { includeArchived });
    return jsonResponse(200, { items });
  }

  // 会话消息历史（续聊/刷新恢复）
  const messagesMatch = /^\/api\/assistant\/conversations\/([^/]+)\/messages$/.exec(pathname);
  if (messagesMatch && request.method === 'GET') {
    if (!config.store) {
      return jsonResponse(200, { items: [] });
    }
    const actor = resolveActor(request, {});
    const conversationId = decodeURIComponent(messagesMatch[1]);
    const items = await config.store.listMessages(actor, conversationId);
    return jsonResponse(200, { items });
  }

  // 会话重命名 / 归档
  const conversationMatch = /^\/api\/assistant\/conversations\/([^/]+)$/.exec(pathname);
  if (conversationMatch && request.method === 'PATCH') {
    if (!config.store) {
      return unavailable();
    }
    const actor = resolveActor(request, {});
    const conversationId = decodeURIComponent(conversationMatch[1]);
    const raw = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    let updated = await config.store.getConversation(actor, conversationId);
    if (!updated) {
      return jsonResponse(404, { error: 'not_found', message: '会话不存在。' });
    }
    if (typeof raw.title === 'string' && raw.title.trim()) {
      updated = (await config.store.renameConversation(actor, conversationId, raw.title)) ?? updated;
    }
    if (typeof raw.archived === 'boolean') {
      updated = (await config.store.setArchived(actor, conversationId, raw.archived)) ?? updated;
    }
    return jsonResponse(200, updated);
  }

  // 会话删除
  if (conversationMatch && request.method === 'DELETE') {
    if (!config.store) {
      return unavailable();
    }
    const actor = resolveActor(request, {});
    const conversationId = decodeURIComponent(conversationMatch[1]);
    const deleted = await config.store.deleteConversation(actor, conversationId);
    return jsonResponse(deleted ? 200 : 404, { deleted });
  }

  // 触发执行（对话一轮）
  if (pathname === `${ASSISTANT_PREFIX}/executions` && request.method === 'POST') {
    if (!base) {
      return unavailable();
    }
    const raw = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const rawAgentId = typeof raw.agentId === 'string' ? raw.agentId.trim() : '';
    const message = typeof raw.message === 'string' ? raw.message : undefined;
    // agentId 现为可选：为空表示「自动」，交由 AgentHub 按意图路由挑最合适的 agent。
    if (typeof message !== 'string' || !message.trim()) {
      return jsonResponse(400, {
        error: 'invalid_request',
        message: '缺少必填字段：message（消息文本）。',
      });
    }
    const agentId = rawAgentId || undefined;
    const actor = resolveActor(request, raw);
    const conversationId = typeof raw.conversationId === 'string' && raw.conversationId.trim() ? raw.conversationId : `conv:${actor}`;
    const body = {
      // 显式选了 agent 就带上；否则请 AgentHub 自动路由（autoRoute 标记 + 省略 agentId）。
      // 注：自动路由是 AgentHub（上游）的能力，本仓只负责按此形态发起；上游契约以 AgentHub 为准。
      ...(agentId ? { agentId } : { autoRoute: true }),
      channelId: personalChannelId(actor),
      threadId: conversationId,
      input: {
        message,
        history: sanitizeHistory(raw.history),
      },
    };
    try {
      const upstream = await fetchFn(`${base}/api/executions`, {
        method: 'POST',
        headers: { ...authHeaders(config), 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const text = await upstream.text();
      if (!upstream.ok) {
        return new Response(text, {
          status: upstream.status,
          headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' },
        });
      }
      let executionId: string | undefined;
      try {
        executionId = (JSON.parse(text) as { executionId?: string }).executionId;
      } catch {
        // 上游成功但响应非预期 JSON：透传原文（不落库）
        return new Response(text, {
          status: upstream.status,
          headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' },
        });
      }
      // 落库（P1，best-effort，失败只记日志不阻断对话）：确保会话存在 + 记录用户这一轮消息。
      // 助手回复由 SSE tap 在 done 时落库（服务端权威，见 pipeAssistantExecutionStream）。
      if (config.store) {
        try {
          await config.store.ensureConversation(actor, conversationId, {
            title: deriveConversationTitle(message),
            agentId,
          });
          await config.store.appendMessage(actor, { conversationId, role: 'user', content: message });
        } catch (persistError) {
          console.error('[assistant] persist user message failed', persistError);
        }
      }
      return jsonResponse(upstream.status, { executionId, conversationId });
    } catch (error) {
      console.error('[assistant] create execution failed', error);
      return unavailable();
    }
  }

  // 取最终结果（前端流式兜底）——排除 /stream（由原始管道处理）
  const resultMatch = RESULT_PATH_RE.exec(pathname);
  if (resultMatch && request.method === 'GET') {
    if (!base) {
      return unavailable();
    }
    const executionId = decodeURIComponent(resultMatch[1]);
    try {
      const upstream = await fetchFn(`${base}/api/executions/${encodeURIComponent(executionId)}`, {
        headers: authHeaders(config),
      });
      const payload = await upstream.text();
      return new Response(payload, {
        status: upstream.status,
        headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' },
      });
    } catch (error) {
      console.error('[assistant] fetch execution result failed', error);
      return unavailable();
    }
  }

  return null;
}

/**
 * SSE 流式反代：直写原始 ServerResponse（不能走 nodeServer 的 arrayBuffer 缓冲路径，
 * 否则无限流永不返回）。逐块把 AgentHub /api/executions/:id/stream 透传给浏览器。
 * 关 buffering（x-accel-buffering: no）避免 nginx/中间层攒包。abortSignal 来自客户端断连。
 */
export async function pipeAssistantExecutionStream(params: {
  request: Request;
  executionId: string;
  config: AssistantServiceConfig;
  outgoing: ServerResponse;
  abortSignal: AbortSignal;
}): Promise<void> {
  const { request, executionId, config, outgoing, abortSignal } = params;
  const fetchFn = config.fetchFn ?? fetch;
  const base = config.agentHubApiUrl ?? process.env.AGENTHUB_API_URL ?? process.env.AGENTHUB_URL;

  if (!base) {
    outgoing.statusCode = 503;
    outgoing.setHeader('content-type', 'application/json');
    outgoing.end(JSON.stringify({ error: 'assistant_unavailable' }));
    return;
  }

  // P1 落库上下文：从 header/query 取 actor 与会话，用于在 done 时把助手回复落库（服务端权威，
  // 不依赖客户端在流结束后再发一次请求；客户端中途断连则不落，避免半截回复入库）。
  const actor = resolveActor(request, {});
  const conversationId = new URL(request.url).searchParams.get('conversationId') ?? undefined;
  let tapBuffer = '';
  let accumulated = '';
  let finalContent: string | null = null;
  let sawDone = false;
  let aborted = false;

  const consumeTap = (chunkText: string) => {
    tapBuffer += chunkText;
    const frames = tapBuffer.split('\n\n');
    tapBuffer = frames.pop() ?? '';
    for (const frame of frames) {
      const event = /event: (.+)/.exec(frame)?.[1];
      const dataRaw = /data: (.+)/s.exec(frame)?.[1];
      if (!dataRaw) {
        continue;
      }
      let data: Record<string, unknown> | undefined;
      try {
        data = JSON.parse(dataRaw) as Record<string, unknown>;
      } catch {
        continue;
      }
      if (event === 'token') {
        accumulated += String((data as { delta?: unknown }).delta ?? '');
      } else if (event === 'done') {
        sawDone = true;
        const output = data.output as { content?: string } | null | undefined;
        finalContent = output?.content ?? accumulated;
      }
    }
  };

  const persistAssistantReply = async () => {
    if (aborted || !config.store || !conversationId) {
      return;
    }
    const content = finalContent ?? (accumulated || '');
    if (!sawDone && !content) {
      return;
    }
    try {
      await config.store.appendMessage(actor, {
        conversationId,
        role: 'assistant' satisfies AssistantMessageRole,
        content: content || '（无输出）',
        executionId,
      });
    } catch (persistError) {
      console.error('[assistant] persist assistant reply failed', persistError);
    }
  };

  try {
    const upstream = await fetchFn(`${base}/api/executions/${encodeURIComponent(executionId)}/stream`, {
      headers: authHeaders(config),
      signal: abortSignal,
    });

    if (!upstream.ok || !upstream.body) {
      // 上游不可流式：回非 2xx，前端据此走「拉一次最终结果」兜底。
      outgoing.statusCode = upstream.status && upstream.status >= 400 ? upstream.status : 502;
      outgoing.setHeader('content-type', 'application/json');
      outgoing.end(JSON.stringify({ error: 'stream_unavailable', status: upstream.status }));
      return;
    }

    outgoing.statusCode = 200;
    outgoing.setHeader('content-type', 'text/event-stream; charset=utf-8');
    outgoing.setHeader('cache-control', 'no-cache, no-transform');
    outgoing.setHeader('connection', 'keep-alive');
    outgoing.setHeader('x-accel-buffering', 'no');

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      if (value && value.byteLength > 0) {
        outgoing.write(Buffer.from(value)); // 原始字节透传，客户端 SSE 不受 tap 影响
        consumeTap(decoder.decode(value, { stream: true }));
      }
    }
    outgoing.end();
    await persistAssistantReply();
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') {
      aborted = true;
      outgoing.end();
      return;
    }
    console.error('[assistant] stream proxy failed', error);
    if (!outgoing.headersSent) {
      outgoing.statusCode = 502;
      outgoing.setHeader('content-type', 'application/json');
      outgoing.end(JSON.stringify({ error: 'stream_proxy_failed' }));
    } else {
      outgoing.end();
    }
  }
}
