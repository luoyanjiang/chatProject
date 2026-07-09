/**
 * 个人工作区 AI 助理 —— 前端 API 客户端（同步对话通道，纯 domain）。
 *
 * 约定同 backendResourceApiClient：domain 层不碰 appRuntime / import.meta，baseUrl 由 app 层注入
 * （见 AssistantView 从 cognitiveOsApiMode 解析后传入）。现有 typed client 不带 x-cognitive-os-actor
 * header 也不消费 SSE；助理这三条端点需统一携带同一 actor header 且要流式，故单独用裸 fetch。
 *
 * 全部经 SignalHub BFF /api/assistant/*（server/assistantService.ts）：BFF 注入 actor → AgentHub
 * 个人频道/会话键并附 service JWT，前端不接触 AgentHub 凭证。baseUrl 为 '' 时走相对路径（生产同源）。
 */

export interface AssistantAgent {
  id: string;
  name: string;
  description?: string;
}

export interface AssistantHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantConversation {
  id: string;
  title: string;
  agentId?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  lastMessageAt?: string;
}

export interface AssistantStoredMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  executionId?: string;
  createdAt: string;
}

export interface AssistantStreamHandlers {
  onToken: (delta: string) => void;
  onDone: (finalContent: string | null) => void;
}

export class AssistantRequestError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'AssistantRequestError';
    this.status = status;
  }
}

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

const actorHeaders = (actor: string): Record<string, string> => ({
  'x-cognitive-os-actor': actor,
  'x-cognitive-os-actor-type': 'user',
});

export async function listAssistantAgents(baseUrl: string, actor: string): Promise<AssistantAgent[]> {
  const res = await fetch(`${trimTrailingSlash(baseUrl)}/api/assistant/agents`, {
    headers: actorHeaders(actor),
  });
  if (!res.ok) {
    throw new AssistantRequestError(`加载助手列表失败（${res.status}）`, res.status);
  }
  const data = (await res.json()) as { items?: AssistantAgent[] };
  return data.items ?? [];
}

export interface CreateAssistantExecutionParams {
  baseUrl: string;
  actor: string;
  agentId: string;
  message: string;
  history: AssistantHistoryTurn[];
  conversationId: string;
}

export interface CreatedAssistantExecution {
  executionId: string;
  conversationId: string;
}

export async function createAssistantExecution(
  params: CreateAssistantExecutionParams,
): Promise<CreatedAssistantExecution> {
  const res = await fetch(`${trimTrailingSlash(params.baseUrl)}/api/assistant/executions`, {
    method: 'POST',
    headers: { ...actorHeaders(params.actor), 'content-type': 'application/json' },
    body: JSON.stringify({
      agentId: params.agentId,
      message: params.message,
      history: params.history,
      conversationId: params.conversationId,
    }),
  });
  if (!res.ok) {
    let message = `触发对话失败（${res.status}）`;
    try {
      const payload = (await res.json()) as { message?: string };
      if (payload.message) {
        message = payload.message;
      }
    } catch {
      // 忽略非 JSON 错误体
    }
    throw new AssistantRequestError(message, res.status);
  }
  const data = (await res.json()) as { executionId?: string; conversationId?: string };
  if (!data.executionId) {
    throw new AssistantRequestError('后端未返回 executionId。', res.status);
  }
  return { executionId: data.executionId, conversationId: data.conversationId ?? params.conversationId };
}

// ─────────────────────────── 会话持久化（P1） ───────────────────────────

export async function listAssistantConversations(
  baseUrl: string,
  actor: string,
  includeArchived = false,
): Promise<AssistantConversation[]> {
  const query = includeArchived ? '?includeArchived=1' : '';
  const res = await fetch(`${trimTrailingSlash(baseUrl)}/api/assistant/conversations${query}`, {
    headers: actorHeaders(actor),
  });
  if (!res.ok) {
    throw new AssistantRequestError(`加载会话列表失败（${res.status}）`, res.status);
  }
  const data = (await res.json()) as { items?: AssistantConversation[] };
  return data.items ?? [];
}

export async function listAssistantConversationMessages(
  baseUrl: string,
  actor: string,
  conversationId: string,
): Promise<AssistantStoredMessage[]> {
  const res = await fetch(
    `${trimTrailingSlash(baseUrl)}/api/assistant/conversations/${encodeURIComponent(conversationId)}/messages`,
    { headers: actorHeaders(actor) },
  );
  if (!res.ok) {
    throw new AssistantRequestError(`加载会话历史失败（${res.status}）`, res.status);
  }
  const data = (await res.json()) as { items?: AssistantStoredMessage[] };
  return data.items ?? [];
}

const patchConversation = async (
  baseUrl: string,
  actor: string,
  conversationId: string,
  patch: { title?: string; archived?: boolean },
): Promise<AssistantConversation | null> => {
  const res = await fetch(
    `${trimTrailingSlash(baseUrl)}/api/assistant/conversations/${encodeURIComponent(conversationId)}`,
    {
      method: 'PATCH',
      headers: { ...actorHeaders(actor), 'content-type': 'application/json' },
      body: JSON.stringify(patch),
    },
  );
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new AssistantRequestError(`更新会话失败（${res.status}）`, res.status);
  }
  return (await res.json()) as AssistantConversation;
};

export const renameAssistantConversation = (baseUrl: string, actor: string, conversationId: string, title: string) =>
  patchConversation(baseUrl, actor, conversationId, { title });

export const archiveAssistantConversation = (
  baseUrl: string,
  actor: string,
  conversationId: string,
  archived: boolean,
) => patchConversation(baseUrl, actor, conversationId, { archived });

export async function deleteAssistantConversation(
  baseUrl: string,
  actor: string,
  conversationId: string,
): Promise<boolean> {
  const res = await fetch(
    `${trimTrailingSlash(baseUrl)}/api/assistant/conversations/${encodeURIComponent(conversationId)}`,
    { method: 'DELETE', headers: actorHeaders(actor) },
  );
  return res.ok;
}

/**
 * 消费执行的 SSE 流。返回是否已 finalized（收到 done 事件）；未 finalized 时调用方应走
 * fetchAssistantResult 兜底拉取最终结果（与 AgentHub MainChat 一致）。
 */
export async function streamAssistantExecution(
  baseUrl: string,
  executionId: string,
  actor: string,
  conversationId: string,
  handlers: AssistantStreamHandlers,
  signal: AbortSignal,
): Promise<boolean> {
  // conversationId 走 query 让服务端 SSE tap 在 done 时把助手回复落库（服务端权威）。
  const res = await fetch(
    `${trimTrailingSlash(baseUrl)}/api/assistant/executions/${encodeURIComponent(executionId)}/stream?conversationId=${encodeURIComponent(conversationId)}`,
    { headers: actorHeaders(actor), signal },
  );
  if (!res.ok || !res.body) {
    return false;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalized = false;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split('\n\n');
    buffer = frames.pop() ?? '';
    for (const frame of frames) {
      const { event, data } = parseSseFrame(frame);
      if (!data) {
        continue;
      }
      if (event === 'token') {
        handlers.onToken(String((data as { delta?: unknown }).delta ?? ''));
      } else if (event === 'done') {
        const output = data.output as { content?: string } | null | undefined;
        handlers.onDone(output?.content ?? null);
        finalized = true;
      }
    }
  }
  return finalized;
}

export async function fetchAssistantResult(
  baseUrl: string,
  executionId: string,
  actor: string,
): Promise<string | null> {
  const res = await fetch(
    `${trimTrailingSlash(baseUrl)}/api/assistant/executions/${encodeURIComponent(executionId)}`,
    { headers: actorHeaders(actor) },
  );
  if (!res.ok) {
    return null;
  }
  const data = (await res.json()) as { output?: { content?: string } };
  return data.output?.content ?? null;
}

interface SseFrame {
  event?: string;
  data?: Record<string, unknown>;
}

/** 解析单个 SSE 帧（event: / data: 两行）。与 AgentHub playground-view-model 同构。 */
export function parseSseFrame(frame: string): SseFrame {
  const event = /event: (.+)/.exec(frame)?.[1];
  const dataRaw = /data: (.+)/s.exec(frame)?.[1];
  let data: Record<string, unknown> | undefined;
  if (dataRaw) {
    try {
      data = JSON.parse(dataRaw) as Record<string, unknown>;
    } catch {
      data = undefined;
    }
  }
  const frameOut: SseFrame = {};
  if (event) {
    frameOut.event = event;
  }
  if (data) {
    frameOut.data = data;
  }
  return frameOut;
}
