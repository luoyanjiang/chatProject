// SignalHub · Phase 3b「正在输入」发送端。
//
// 频道输入框每次敲键都会调 notifyRealtimeTyping()，这里做节流（默认 2.5s）后
// POST /realtime/typing，避免每个字符打一次网络请求。realtime hook 用
// configureRealtimeTypingSender() 注入 backend 地址与当前用户身份；local 模式
// （未配置）静默丢弃。停止输入不显式发 stop——对端 TTL 到期自动清（更省心也更稳）。

interface TypingSenderConfig {
  backendBaseUrl: string;
  workspaceId: string;
  userId: string;
  userName?: string;
}

let config: TypingSenderConfig | null = null;
// -∞ 起步：首次输入必发，节流只在两次实际发送之间生效（与 Date.now 量级无关）。
let lastSentAt = Number.NEGATIVE_INFINITY;

/** 节流窗口：窗口内的重复输入只发一次 typing 心跳。 */
export const TYPING_SEND_THROTTLE_MS = 2_500;

/** realtime hook 注入/清除发送配置（未配置即禁用发送）。 */
export function configureRealtimeTypingSender(next: TypingSenderConfig | null): void {
  config = next;
}

/** 供测试重置节流状态。 */
export function resetRealtimeTypingSender(): void {
  config = null;
  lastSentAt = Number.NEGATIVE_INFINITY;
}

/**
 * 频道输入时调用：节流后广播「本用户正在该频道输入」。
 * 返回是否真正发出了请求（节流命中/未配置时为 false，便于测试）。
 */
export function notifyRealtimeTyping(
  channelId: string,
  deps?: { nowMs?: number; fetchImpl?: typeof fetch },
): boolean {
  if (!config || !channelId) {
    return false;
  }
  const nowMs = deps?.nowMs ?? Date.now();
  if (nowMs - lastSentAt < TYPING_SEND_THROTTLE_MS) {
    return false;
  }
  lastSentAt = nowMs;
  const { backendBaseUrl, workspaceId, userId, userName } = config;
  const fetchImpl = deps?.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : undefined);
  if (!fetchImpl) {
    return false;
  }
  fetchImpl(`${backendBaseUrl}/api/workspaces/${encodeURIComponent(workspaceId)}/realtime/typing`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ userId, userName, channelId, isTyping: true }),
  }).catch(() => {
    /* typing 心跳 best-effort，失败忽略 */
  });
  return true;
}
