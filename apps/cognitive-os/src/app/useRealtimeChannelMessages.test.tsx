// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

import { useRealtimeChannelMessages } from './useRealtimeChannelMessages';
import { getRealtimePresenceStatus } from '../domain/realtimePresenceStore';
import { getRealtimeTypingState, selectTypingUsers } from '../domain/realtimeTypingStore';
import { notifyRealtimeTyping, resetRealtimeTypingSender } from '../domain/realtimeTypingSender';
import type { ChannelMessage, ChannelThread } from '../domain/types';
import type { DirectMessageRecord } from '../domain/directMessageConversations';

// 假 EventSource：捕获 addEventListener 的处理器，测试里手动 emit SSE 帧。
class FakeEventSource {
  static instances: FakeEventSource[] = [];
  url: string;
  closed = false;
  private listeners: Record<string, Array<(event: MessageEvent) => void>> = {};

  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, fn: (event: MessageEvent) => void): void {
    (this.listeners[type] ??= []).push(fn);
  }

  removeEventListener(type: string, fn: (event: MessageEvent) => void): void {
    this.listeners[type] = (this.listeners[type] ?? []).filter((listener) => listener !== fn);
  }

  close(): void {
    this.closed = true;
  }

  emit(type: string, data: unknown): void {
    for (const fn of this.listeners[type] ?? []) {
      fn({ data: JSON.stringify(data) } as MessageEvent);
    }
  }
}

function makeThread(): ChannelThread {
  return {
    id: 't1',
    channelId: 'c1',
    rootMessageId: 'm1',
    participantIds: ['me', 'u2'],
    followerIds: [],
    replyCount: 0,
    unreadByUserIds: ['u2'],
    linkedSignalIds: [],
    linkedIdeaIds: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    status: 'active',
  };
}

let originalEventSource: unknown;
let originalFetch: unknown;

beforeEach(() => {
  FakeEventSource.instances = [];
  originalEventSource = (globalThis as { EventSource?: unknown }).EventSource;
  originalFetch = globalThis.fetch;
  (globalThis as { EventSource?: unknown }).EventSource = FakeEventSource;
  globalThis.fetch = vi.fn().mockResolvedValue({ ok: true }) as unknown as typeof fetch;
});

afterEach(() => {
  (globalThis as { EventSource?: unknown }).EventSource = originalEventSource;
  globalThis.fetch = originalFetch as typeof fetch;
  resetRealtimeTypingSender();
  vi.restoreAllMocks();
});

describe('useRealtimeChannelMessages 前端集成', () => {
  it('presence / typing / read-receipt 帧路由进对应 store，并配置心跳与 typing 发送端', () => {
    let messages: ChannelMessage[] = [];
    let threads: ChannelThread[] = [makeThread()];
    let dms: DirectMessageRecord[] = [];
    const setChannelMessages = (updater: ChannelMessage[] | ((prev: ChannelMessage[]) => ChannelMessage[])) => {
      messages = typeof updater === 'function' ? (updater as (p: ChannelMessage[]) => ChannelMessage[])(messages) : updater;
    };
    const setChannelThreads = (updater: ChannelThread[] | ((prev: ChannelThread[]) => ChannelThread[])) => {
      threads = typeof updater === 'function' ? (updater as (p: ChannelThread[]) => ChannelThread[])(threads) : updater;
    };
    const setDirectMessages = (updater: DirectMessageRecord[] | ((prev: DirectMessageRecord[]) => DirectMessageRecord[])) => {
      dms = typeof updater === 'function' ? (updater as (p: DirectMessageRecord[]) => DirectMessageRecord[])(dms) : updater;
    };

    const { unmount } = renderHook(() =>
      useRealtimeChannelMessages({
        backendBaseUrl: 'http://backend',
        workspaceId: 'ws-1',
        setChannelMessages: setChannelMessages as never,
        setChannelThreads: setChannelThreads as never,
        setDirectMessages: setDirectMessages as never,
        currentUserId: 'me',
        currentUserName: '我',
      }),
    );

    const source = FakeEventSource.instances[0];
    expect(source).toBeDefined();
    expect(source.url).toContain('/api/workspaces/ws-1/realtime/stream');
    expect(source.url).toContain('userId=me'); // 私信定向订阅需带 userId

    // 首次心跳应已发出（presence POST）。
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://backend/api/workspaces/ws-1/realtime/presence',
      expect.objectContaining({ method: 'POST' }),
    );

    // presence 帧 → presence store。
    source.emit('presence', { payload: { presence: [{ userId: 'u2', status: 'online' }] } });
    expect(getRealtimePresenceStatus('u2')).toBe('online');

    // typing 帧 → typing store。
    source.emit('typing', { channelId: 'c1', payload: { userId: 'u2', userName: '同事', isTyping: true } });
    expect(selectTypingUsers(getRealtimeTypingState(), 'c1', 'me')).toEqual([{ userId: 'u2', userName: '同事' }]);

    // read-receipt 帧 → channelThreads 合并。
    source.emit('read-receipt', {
      payload: { threadId: 't1', channelId: 'c1', userId: 'u2', readAt: '2026-01-02T00:00:00.000Z' },
    });
    expect(threads[0].unreadByUserIds).toEqual([]);
    expect(threads[0].readReceiptsByUserId?.u2?.readAt).toBe('2026-01-02T00:00:00.000Z');

    // direct-message 帧 → directMessages 合并。
    source.emit('direct-message', {
      payload: {
        id: 'dm-x-1',
        conversationId: 'dm-human-sales',
        channelId: 'channel-sales',
        authorKind: 'human',
        authorName: '销售负责人',
        content: '私聊你一下',
        createdAt: '2026-01-03T00:00:00.000Z',
      },
    });
    expect(dms).toHaveLength(1);
    expect(dms[0]).toMatchObject({ id: 'dm-x-1', authorName: '销售负责人', content: '私聊你一下' });

    // typing 发送端已按当前用户配置：composer 调 notifyRealtimeTyping 会真正 POST。
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockClear();
    expect(notifyRealtimeTyping('c1')).toBe(true);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://backend/api/workspaces/ws-1/realtime/typing',
      expect.objectContaining({ method: 'POST' }),
    );

    // 卸载清理：EventSource 关闭 + presence 清空。
    unmount();
    expect(source.closed).toBe(true);
    expect(getRealtimePresenceStatus('u2')).toBeUndefined();
  });

  it('local 模式（无 backendBaseUrl）不建立连接', () => {
    renderHook(() =>
      useRealtimeChannelMessages({
        workspaceId: 'ws-1',
        setChannelMessages: (() => {}) as never,
      }),
    );
    expect(FakeEventSource.instances).toHaveLength(0);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});
