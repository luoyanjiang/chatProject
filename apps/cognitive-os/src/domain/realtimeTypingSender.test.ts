import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  TYPING_SEND_THROTTLE_MS,
  configureRealtimeTypingSender,
  notifyRealtimeTyping,
  resetRealtimeTypingSender,
} from './realtimeTypingSender';

afterEach(() => {
  resetRealtimeTypingSender();
});

describe('notifyRealtimeTyping', () => {
  it('未配置时不发送', () => {
    const fetchImpl = vi.fn();
    expect(notifyRealtimeTyping('c1', { nowMs: 1_000, fetchImpl: fetchImpl as unknown as typeof fetch })).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('配置后 POST typing，并按节流窗口去重', () => {
    const fetchImpl = vi.fn().mockResolvedValue(undefined);
    configureRealtimeTypingSender({ backendBaseUrl: 'http://h', workspaceId: 'ws 1', userId: 'u1', userName: '阿明' });

    expect(notifyRealtimeTyping('c1', { nowMs: 1_000, fetchImpl: fetchImpl as unknown as typeof fetch })).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('http://h/api/workspaces/ws%201/realtime/typing');
    expect(JSON.parse((init as RequestInit).body as string)).toEqual({
      userId: 'u1',
      userName: '阿明',
      channelId: 'c1',
      isTyping: true,
    });

    // 节流窗口内的第二次输入被抑制。
    expect(
      notifyRealtimeTyping('c1', { nowMs: 1_000 + TYPING_SEND_THROTTLE_MS - 1, fetchImpl: fetchImpl as unknown as typeof fetch }),
    ).toBe(false);
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    // 越过窗口后再次发送。
    expect(
      notifyRealtimeTyping('c1', { nowMs: 1_000 + TYPING_SEND_THROTTLE_MS, fetchImpl: fetchImpl as unknown as typeof fetch }),
    ).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('置空配置后停止发送', () => {
    const fetchImpl = vi.fn().mockResolvedValue(undefined);
    configureRealtimeTypingSender({ backendBaseUrl: 'http://h', workspaceId: 'ws', userId: 'u1' });
    configureRealtimeTypingSender(null);
    expect(notifyRealtimeTyping('c1', { nowMs: 5_000, fetchImpl: fetchImpl as unknown as typeof fetch })).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
