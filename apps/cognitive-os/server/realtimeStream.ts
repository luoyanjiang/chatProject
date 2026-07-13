// SignalHub · Phase 1 消息实时投递（IM 路线图 §3）。
//
// Server-Sent Events 通道：把 realtimeBus 的事件按 workspace 推给订阅客户端。
// 复用仓库里已有的 SSE 范式（assistantService.pipeAssistantExecutionStream）——直写
// 原始 outgoing 管道、长连接、心跳保活，绕开 nodeServer 的 arrayBuffer 缓冲路径。

import type { RealtimeBus, RealtimeEvent } from './realtimeBus';

/** 匹配 `GET /api/workspaces/:workspaceId/realtime/stream`，命中返回 workspaceId。 */
export const matchRealtimeStreamWorkspaceId = (
  method: string | undefined,
  pathname: string,
): string | null => {
  if (method !== 'GET') {
    return null;
  }
  const match = pathname.match(/^\/api\/workspaces\/([^/]+)\/realtime\/stream$/);
  return match ? decodeURIComponent(match[1]) : null;
};

/** 匹配 `POST /api/workspaces/:workspaceId/realtime/presence`（在线心跳），返回 workspaceId。 */
export const matchRealtimePresenceWorkspaceId = (
  method: string | undefined,
  pathname: string,
): string | null => {
  if (method !== 'POST') {
    return null;
  }
  const match = pathname.match(/^\/api\/workspaces\/([^/]+)\/realtime\/presence$/);
  return match ? decodeURIComponent(match[1]) : null;
};

/** 匹配 `POST /api/workspaces/:workspaceId/realtime/typing`（正在输入），返回 workspaceId。 */
export const matchRealtimeTypingWorkspaceId = (
  method: string | undefined,
  pathname: string,
): string | null => {
  if (method !== 'POST') {
    return null;
  }
  const match = pathname.match(/^\/api\/workspaces\/([^/]+)\/realtime\/typing$/);
  return match ? decodeURIComponent(match[1]) : null;
};

/** 匹配 `POST /api/workspaces/:workspaceId/realtime/direct-message`（私信中继），返回 workspaceId。 */
export const matchRealtimeDirectMessageWorkspaceId = (
  method: string | undefined,
  pathname: string,
): string | null => {
  if (method !== 'POST') {
    return null;
  }
  const match = pathname.match(/^\/api\/workspaces\/([^/]+)\/realtime\/direct-message$/);
  return match ? decodeURIComponent(match[1]) : null;
};

/** 事件是否应投递给该 viewer：无 targetUserIds（广播）恒真；有则要求命中白名单。 */
export const shouldDeliverToViewer = (event: RealtimeEvent, viewerUserId?: string): boolean => {
  if (!event.targetUserIds || event.targetUserIds.length === 0) {
    return true;
  }
  return viewerUserId != null && event.targetUserIds.includes(viewerUserId);
};

/** SSE 需要的最小可写接口（Node ServerResponse 满足）。 */
export interface SseWritable {
  statusCode: number;
  setHeader(name: string, value: string): void;
  write(chunk: string): void;
  end(): void;
}

export interface RealtimeStreamHandle {
  close: () => void;
}

const formatSseEvent = (event: RealtimeEvent): string =>
  `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;

/**
 * 启动一条实时 SSE 流：写头 → 订阅 workspace → 每个事件写一条 SSE → 心跳保活。
 * 返回的 handle.close()（或 onClose 触发）会取消订阅、停心跳、结束响应。幂等。
 */
export function startRealtimeStream(params: {
  bus: RealtimeBus;
  workspaceId: string;
  outgoing: SseWritable;
  /** 当前连接所属用户 id（私信定向投递用；缺省则只收广播事件）。 */
  viewerUserId?: string;
  /** 注册连接关闭回调（如 incoming.on('close', cb)），用于清理。 */
  onClose?: (cb: () => void) => void;
  /** 心跳间隔（ms），默认 25s；<=0 关闭心跳（测试用）。 */
  heartbeatMs?: number;
  /** 连接建立后立即下发的事件（如当前 presence 快照），让新客户端不必等下一次变化。 */
  initialEvents?: RealtimeEvent[];
  setInterval?: (cb: () => void, ms: number) => ReturnType<typeof setInterval>;
  clearInterval?: (handle: ReturnType<typeof setInterval>) => void;
}): RealtimeStreamHandle {
  const { bus, workspaceId, outgoing } = params;
  const heartbeatMs = params.heartbeatMs ?? 25_000;
  const setIntervalFn = params.setInterval ?? setInterval;
  const clearIntervalFn = params.clearInterval ?? clearInterval;

  outgoing.statusCode = 200;
  outgoing.setHeader('content-type', 'text/event-stream; charset=utf-8');
  outgoing.setHeader('cache-control', 'no-cache, no-transform');
  outgoing.setHeader('connection', 'keep-alive');
  // 禁用 nginx 等反代缓冲，事件才能即时到达。
  outgoing.setHeader('x-accel-buffering', 'no');

  // 客户端 EventSource 断线重连间隔 + 一个注释帧把响应头立即冲刷出去。
  outgoing.write('retry: 3000\n\n');
  outgoing.write(': connected\n\n');
  for (const event of params.initialEvents ?? []) {
    if (shouldDeliverToViewer(event, params.viewerUserId)) {
      outgoing.write(formatSseEvent(event));
    }
  }

  let closed = false;
  const unsubscribe = bus.subscribe(workspaceId, (event) => {
    if (closed) {
      return;
    }
    // 私信等定向事件只发给白名单里的 viewer，避免把 DM 内容扇给整个 workspace。
    if (!shouldDeliverToViewer(event, params.viewerUserId)) {
      return;
    }
    try {
      outgoing.write(formatSseEvent(event));
    } catch {
      close();
    }
  });

  let heartbeat: ReturnType<typeof setInterval> | undefined;
  if (heartbeatMs > 0) {
    heartbeat = setIntervalFn(() => {
      if (closed) {
        return;
      }
      try {
        outgoing.write(': ping\n\n');
      } catch {
        close();
      }
    }, heartbeatMs);
    (heartbeat as { unref?: () => void }).unref?.();
  }

  function close(): void {
    if (closed) {
      return;
    }
    closed = true;
    unsubscribe();
    if (heartbeat) {
      clearIntervalFn(heartbeat);
    }
    try {
      outgoing.end();
    } catch {
      // 连接可能已被对端关闭，忽略。
    }
  }

  params.onClose?.(close);

  return { close };
}
