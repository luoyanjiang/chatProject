import { get } from 'node:http';

import { describe, expect, it } from 'vitest';

import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import { createCognitiveOsBackendService } from './backendService';
import { startCognitiveOsServer } from './nodeServer';
import { createInProcessRealtimeBus, type RealtimeEvent } from './realtimeBus';
import {
  matchRealtimeDirectMessageWorkspaceId,
  matchRealtimePresenceWorkspaceId,
  matchRealtimeStreamWorkspaceId,
  matchRealtimeTypingWorkspaceId,
  shouldDeliverToViewer,
  startRealtimeStream,
  type SseWritable,
} from './realtimeStream';
import { MemoryWorkspaceStore } from './workspaceStore';

const jsonRequest = (path: string, body?: unknown) =>
  new Request(`http://localhost${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });

class FakeSse implements SseWritable {
  statusCode = 0;
  headers: Record<string, string> = {};
  chunks: string[] = [];
  ended = false;
  setHeader(name: string, value: string): void {
    this.headers[name] = value;
  }
  write(chunk: string): void {
    this.chunks.push(chunk);
  }
  end(): void {
    this.ended = true;
  }
  body(): string {
    return this.chunks.join('');
  }
}

describe('matchRealtimeStreamWorkspaceId', () => {
  it('匹配 GET 的 realtime stream 路由并解码 workspaceId', () => {
    expect(matchRealtimeStreamWorkspaceId('GET', '/api/workspaces/ws-1/realtime/stream')).toBe('ws-1');
    expect(matchRealtimeStreamWorkspaceId('GET', '/api/workspaces/ws%201/realtime/stream')).toBe('ws 1');
  });
  it('非 GET 或非该路由返回 null', () => {
    expect(matchRealtimeStreamWorkspaceId('POST', '/api/workspaces/ws-1/realtime/stream')).toBeNull();
    expect(matchRealtimeStreamWorkspaceId('GET', '/api/workspaces/ws-1/channels')).toBeNull();
    expect(matchRealtimeStreamWorkspaceId('GET', '/api/workspaces/ws-1/realtime/stream/extra')).toBeNull();
  });
});

describe('presence / typing 路由匹配', () => {
  it('POST presence / typing 命中并解码 workspaceId', () => {
    expect(matchRealtimePresenceWorkspaceId('POST', '/api/workspaces/ws-1/realtime/presence')).toBe('ws-1');
    expect(matchRealtimeTypingWorkspaceId('POST', '/api/workspaces/ws-1/realtime/typing')).toBe('ws-1');
  });
  it('方法/路径不符返回 null', () => {
    expect(matchRealtimePresenceWorkspaceId('GET', '/api/workspaces/ws-1/realtime/presence')).toBeNull();
    expect(matchRealtimeTypingWorkspaceId('POST', '/api/workspaces/ws-1/realtime/stream')).toBeNull();
  });
  it('POST direct-message 命中并解码 workspaceId', () => {
    expect(matchRealtimeDirectMessageWorkspaceId('POST', '/api/workspaces/ws-1/realtime/direct-message')).toBe('ws-1');
    expect(matchRealtimeDirectMessageWorkspaceId('GET', '/api/workspaces/ws-1/realtime/direct-message')).toBeNull();
  });
});

describe('shouldDeliverToViewer', () => {
  const base: RealtimeEvent = { type: 'direct-message', workspaceId: 'ws', payload: {}, emittedAt: 'x' };
  it('无 targetUserIds（广播）恒投递', () => {
    expect(shouldDeliverToViewer(base, undefined)).toBe(true);
    expect(shouldDeliverToViewer({ ...base, targetUserIds: [] }, 'u1')).toBe(true);
  });
  it('有 targetUserIds 时仅投给命中 viewer', () => {
    const targeted = { ...base, targetUserIds: ['u1', 'u2'] };
    expect(shouldDeliverToViewer(targeted, 'u2')).toBe(true);
    expect(shouldDeliverToViewer(targeted, 'u3')).toBe(false);
    expect(shouldDeliverToViewer(targeted, undefined)).toBe(false);
  });
});

describe('startRealtimeStream', () => {
  it('写 SSE 头 + 初始帧，并把订阅事件写成 SSE 帧', () => {
    const bus = createInProcessRealtimeBus();
    const sse = new FakeSse();
    startRealtimeStream({ bus, workspaceId: 'ws-1', outgoing: sse, heartbeatMs: 0 });

    expect(sse.statusCode).toBe(200);
    expect(sse.headers['content-type']).toContain('text/event-stream');
    expect(sse.body()).toContain(': connected');

    const event: RealtimeEvent = {
      type: 'channel-message',
      workspaceId: 'ws-1',
      channelId: 'c1',
      payload: { id: 'm1', content: 'hi' },
      emittedAt: '2026-07-12T00:00:00.000Z',
    };
    bus.publish(event);

    const body = sse.body();
    expect(body).toContain('event: channel-message\n');
    expect(body).toContain(`data: ${JSON.stringify(event)}\n\n`);
  });

  it('连接建立后立即下发 initialEvents（如 presence 快照）', () => {
    const bus = createInProcessRealtimeBus();
    const sse = new FakeSse();
    const initial: RealtimeEvent = {
      type: 'presence',
      workspaceId: 'ws-1',
      payload: { presence: [{ userId: 'u1', status: 'online' }] },
      emittedAt: '2026-07-13T00:00:00.000Z',
    };
    startRealtimeStream({ bus, workspaceId: 'ws-1', outgoing: sse, heartbeatMs: 0, initialEvents: [initial] });
    const body = sse.body();
    expect(body.indexOf('event: presence')).toBeGreaterThan(body.indexOf(': connected'));
    expect(body).toContain('"userId":"u1"');
  });

  it('只投递本 workspace 的事件', () => {
    const bus = createInProcessRealtimeBus();
    const sse = new FakeSse();
    startRealtimeStream({ bus, workspaceId: 'ws-1', outgoing: sse, heartbeatMs: 0 });
    const before = sse.chunks.length;

    bus.publish({
      type: 'channel-message',
      workspaceId: 'ws-2',
      payload: { id: 'other' },
      emittedAt: '2026-07-12T00:00:00.000Z',
    });

    expect(sse.chunks.length).toBe(before); // 无新帧
  });

  it('定向事件只投给白名单 viewer（私信不外泄）', () => {
    const bus = createInProcessRealtimeBus();
    const recipient = new FakeSse();
    const bystander = new FakeSse();
    startRealtimeStream({ bus, workspaceId: 'ws-1', outgoing: recipient, viewerUserId: 'u2', heartbeatMs: 0 });
    startRealtimeStream({ bus, workspaceId: 'ws-1', outgoing: bystander, viewerUserId: 'u9', heartbeatMs: 0 });

    bus.publish({
      type: 'direct-message',
      workspaceId: 'ws-1',
      targetUserIds: ['u1', 'u2'],
      payload: { id: 'dm-1', content: '私密' },
      emittedAt: 'x',
    });

    expect(recipient.body()).toContain('event: direct-message');
    expect(recipient.body()).toContain('私密');
    expect(bystander.body()).not.toContain('event: direct-message'); // 不在白名单，收不到
  });

  it('close 取消订阅、停心跳并结束响应；之后事件不再写入', () => {
    const bus = createInProcessRealtimeBus();
    const sse = new FakeSse();
    const cleared: Array<ReturnType<typeof setInterval>> = [];
    const fakeHandle = 42 as unknown as ReturnType<typeof setInterval>;
    const handle = startRealtimeStream({
      bus,
      workspaceId: 'ws-1',
      outgoing: sse,
      heartbeatMs: 25_000,
      setInterval: () => fakeHandle,
      clearInterval: (h) => cleared.push(h),
    });
    expect(bus.subscriberCount('ws-1')).toBe(1);

    handle.close();

    expect(bus.subscriberCount('ws-1')).toBe(0);
    expect(sse.ended).toBe(true);
    expect(cleared).toContain(fakeHandle);

    const after = sse.chunks.length;
    bus.publish({ type: 'channel-message', workspaceId: 'ws-1', payload: {}, emittedAt: 'x' });
    expect(sse.chunks.length).toBe(after);
  });

  it('onClose 回调触发时自动清理', () => {
    const bus = createInProcessRealtimeBus();
    const sse = new FakeSse();
    let closer: (() => void) | undefined;
    startRealtimeStream({
      bus,
      workspaceId: 'ws-1',
      outgoing: sse,
      heartbeatMs: 0,
      onClose: (cb) => {
        closer = cb;
      },
    });
    expect(bus.subscriberCount('ws-1')).toBe(1);
    closer?.();
    expect(bus.subscriberCount('ws-1')).toBe(0);
  });
});

describe('backend service publishes realtime events on channel message create', () => {
  it('消息落库后 realtimePublish 收到 channel-message 事件', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-07-12T12:00:00.000Z');
    const actor = snapshot.channelMembers.find(
      (member) =>
        member.channelId === 'channel-sales' &&
        member.invitationStatus !== 'pending' &&
        member.invitationStatus !== 'rejected',
    );
    expect(actor).toBeDefined();

    const store = new MemoryWorkspaceStore({ initialSnapshots: { 'ws-rt': snapshot } });
    const published: RealtimeEvent[] = [];
    const service = createCognitiveOsBackendService({
      store,
      realtimePublish: (event) => published.push(event),
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-rt/channels/channel-sales/messages', {
        actorId: actor!.id,
        content: '实时投递验证消息',
      }),
    );
    expect(response.status).toBeLessThan(300);

    const messageEvents = published.filter((event) => event.type === 'channel-message');
    expect(messageEvents.length).toBeGreaterThanOrEqual(1);
    const event = messageEvents[messageEvents.length - 1];
    expect(event.workspaceId).toBe('ws-rt');
    expect(event.channelId).toBe('channel-sales');
    expect((event.payload as { content?: string }).content).toBe('实时投递验证消息');
    expect((event.payload as { id?: string }).id).toBeTruthy();
  });

  it('编辑/反应/删除也各自扇出对应实时事件', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-07-12T12:00:00.000Z');
    const actor = snapshot.channelMembers.find(
      (member) =>
        member.channelId === 'channel-sales' &&
        member.invitationStatus !== 'pending' &&
        member.invitationStatus !== 'rejected',
    )!;
    const store = new MemoryWorkspaceStore({ initialSnapshots: { 'ws-life': snapshot } });
    const published: RealtimeEvent[] = [];
    const service = createCognitiveOsBackendService({
      store,
      realtimePublish: (event) => published.push(event),
    });
    const base = '/api/workspaces/ws-life/channels/channel-sales';

    const created = await service.handle(
      jsonRequest(`${base}/messages`, { actorId: actor.id, content: '生命周期消息' }),
    );
    expect(created.status).toBeLessThan(300);
    const messageId = published.find((e) => e.type === 'channel-message')!.payload as { id: string };
    expect(messageId.id).toBeTruthy();

    await service.handle(
      new Request(`http://localhost${base}/messages/${messageId.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ actorId: actor.id, content: '编辑后的内容' }),
      }),
    );
    await service.handle(
      jsonRequest(`${base}/messages/${messageId.id}/reactions`, {
        actorId: actor.id,
        reactionKey: 'thumbsup',
        label: '👍',
      }),
    );
    await service.handle(
      new Request(`http://localhost${base}/messages/${messageId.id}`, {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ actorId: actor.id }),
      }),
    );

    const types = published.map((e) => e.type);
    expect(types).toContain('channel-message-updated');
    expect(types).toContain('channel-message-reaction');
    expect(types).toContain('channel-message-deleted');
    const deleted = published.find((e) => e.type === 'channel-message-deleted')!.payload as { id: string };
    expect(deleted.id).toBe(messageId.id);
  });

  it('线程标记已读扇出 read-receipt 事件', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-07-13T12:00:00.000Z');
    const actor = snapshot.channelMembers.find(
      (member) =>
        member.channelId === 'channel-sales' &&
        member.invitationStatus !== 'pending' &&
        member.invitationStatus !== 'rejected',
    )!;
    const store = new MemoryWorkspaceStore({ initialSnapshots: { 'ws-rr': snapshot } });
    const published: RealtimeEvent[] = [];
    const service = createCognitiveOsBackendService({
      store,
      realtimePublish: (event) => published.push(event),
    });
    const base = '/api/workspaces/ws-rr/channels/channel-sales';

    await service.handle(jsonRequest(`${base}/messages`, { actorId: actor.id, content: '读回执测试根消息' }));
    const messageId = (published.find((e) => e.type === 'channel-message')!.payload as { id: string }).id;

    const threadRes = await service.handle(
      jsonRequest(`${base}/threads`, { actorId: actor.id, rootMessageId: messageId }),
    );
    const threadId = ((await threadRes.json()) as { thread: { id: string } }).thread.id;
    expect(threadId).toBeTruthy();

    const readRes = await service.handle(jsonRequest(`${base}/threads/${threadId}/read`, { actorId: actor.id }));
    expect(readRes.status).toBeLessThan(300);

    const receipt = published.find((e) => e.type === 'read-receipt');
    expect(receipt).toBeDefined();
    expect(receipt!.workspaceId).toBe('ws-rr');
    expect((receipt!.payload as { threadId: string; userId: string }).threadId).toBe(threadId);
    expect((receipt!.payload as { userId: string }).userId).toBe(actor.id);
  });

  it('未提供 realtimePublish 时消息创建照常成功（不抛错）', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-07-12T12:00:00.000Z');
    const actor = snapshot.channelMembers.find(
      (member) =>
        member.channelId === 'channel-sales' &&
        member.invitationStatus !== 'pending' &&
        member.invitationStatus !== 'rejected',
    );
    const store = new MemoryWorkspaceStore({ initialSnapshots: { 'ws-rt2': snapshot } });
    const service = createCognitiveOsBackendService({ store });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-rt2/channels/channel-sales/messages', {
        actorId: actor!.id,
        content: '无实时钩子也能发',
      }),
    );
    expect(response.status).toBeLessThan(300);
  });
});

describe('nodeServer realtime SSE endpoint (live)', () => {
  it('GET …/realtime/stream 返回 200 text/event-stream 且推送落库的新消息', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-07-12T12:00:00.000Z');
    const actor = snapshot.channelMembers.find(
      (member) =>
        member.channelId === 'channel-sales' &&
        member.invitationStatus !== 'pending' &&
        member.invitationStatus !== 'rejected',
    );
    const store = new MemoryWorkspaceStore({ initialSnapshots: { 'ws-live': snapshot } });
    const runtime = await startCognitiveOsServer({ host: '127.0.0.1', port: 0, store });
    const base = `http://127.0.0.1:${runtime.port}`;

    try {
      // 打开 SSE 长连接，累积收到的原始帧。
      const received: string[] = [];
      const req = get(`${base}/api/workspaces/ws-live/realtime/stream`);
      const streamRes = await new Promise<import('node:http').IncomingMessage>((resolve, reject) => {
        req.on('response', resolve);
        req.on('error', reject);
      });
      // destroy 后 socket 可能抛 ECONNRESET；吞掉避免未处理 error 事件。
      req.on('error', () => {});
      expect(streamRes.statusCode).toBe(200);
      expect(String(streamRes.headers['content-type'])).toContain('text/event-stream');
      streamRes.on('data', (chunk: Buffer) => received.push(chunk.toString('utf8')));

      // 等订阅建立（收到 ": connected"），再 POST 一条消息。
      await vi_waitFor(() => received.join('').includes(': connected'));

      const postRes = await fetch(`${base}/api/workspaces/ws-live/channels/channel-sales/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ actorId: actor!.id, content: 'SSE 实时到达' }),
      });
      expect(postRes.status).toBeLessThan(300);

      // SSE 流应实时收到该消息事件。
      await vi_waitFor(() => {
        const body = received.join('');
        return body.includes('event: channel-message') && body.includes('SSE 实时到达');
      });

      req.destroy();
    } finally {
      await runtime.close();
    }
  });

  it('presence 心跳与 typing 经 POST 端点实时到达 SSE 订阅者', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: { 'ws-pt': createInitialCognitiveOsSnapshot('2026-07-13T00:00:00.000Z') },
    });
    const runtime = await startCognitiveOsServer({ host: '127.0.0.1', port: 0, store });
    const base = `http://127.0.0.1:${runtime.port}`;

    try {
      const received: string[] = [];
      const req = get(`${base}/api/workspaces/ws-pt/realtime/stream`);
      const streamRes = await new Promise<import('node:http').IncomingMessage>((resolve, reject) => {
        req.on('response', resolve);
        req.on('error', reject);
      });
      req.on('error', () => {});
      streamRes.on('data', (chunk: Buffer) => received.push(chunk.toString('utf8')));
      await vi_waitFor(() => received.join('').includes(': connected'));

      // 在线心跳 → 广播 presence 快照含该用户。
      const presenceRes = await fetch(`${base}/api/workspaces/ws-pt/realtime/presence`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ userId: 'member-sales-owner', status: 'online' }),
      });
      expect(presenceRes.status).toBe(200);
      await vi_waitFor(() => {
        const body = received.join('');
        return body.includes('event: presence') && body.includes('member-sales-owner');
      });

      // 正在输入 → 广播 typing 事件。
      const typingRes = await fetch(`${base}/api/workspaces/ws-pt/realtime/typing`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ userId: 'member-sales-owner', channelId: 'channel-sales', isTyping: true }),
      });
      expect(typingRes.status).toBe(200);
      await vi_waitFor(() => {
        const body = received.join('');
        return body.includes('event: typing') && body.includes('channel-sales');
      });

      req.destroy();
    } finally {
      await runtime.close();
    }
  });

  it('私信经 direct-message 端点定向到达收件人 SSE、不到达无关者', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: { 'ws-dm': createInitialCognitiveOsSnapshot('2026-07-13T00:00:00.000Z') },
    });
    const runtime = await startCognitiveOsServer({ host: '127.0.0.1', port: 0, store });
    const base = `http://127.0.0.1:${runtime.port}`;

    try {
      // 收件人 u2 与无关者 u9 各开一条带 userId 的 SSE。
      const recvRecipient: string[] = [];
      const recvBystander: string[] = [];
      const reqRecipient = get(`${base}/api/workspaces/ws-dm/realtime/stream?userId=u2`);
      const reqBystander = get(`${base}/api/workspaces/ws-dm/realtime/stream?userId=u9`);
      const waitResponse = (req: ReturnType<typeof get>) =>
        new Promise<import('node:http').IncomingMessage>((resolve, reject) => {
          req.on('response', resolve);
          req.on('error', reject);
        });
      // 销毁连接时对端 socket 可能抛 ECONNRESET；吞掉避免未处理 error 事件干扰其他用例。
      reqRecipient.on('error', () => {});
      reqBystander.on('error', () => {});
      (await waitResponse(reqRecipient)).on('data', (c: Buffer) => recvRecipient.push(c.toString('utf8')));
      (await waitResponse(reqBystander)).on('data', (c: Buffer) => recvBystander.push(c.toString('utf8')));
      await vi_waitFor(() => recvRecipient.join('').includes(': connected') && recvBystander.join('').includes(': connected'));

      const dmRes = await fetch(`${base}/api/workspaces/ws-dm/realtime/direct-message`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          record: { id: 'dm-live-1', conversationId: 'dm-human-sales', channelId: 'channel-sales', content: '仅收件人可见' },
          targetUserIds: ['u1', 'u2'],
        }),
      });
      expect(dmRes.status).toBe(200);

      // 收件人实时收到；无关者收不到。
      await vi_waitFor(() => {
        const body = recvRecipient.join('');
        return body.includes('event: direct-message') && body.includes('dm-live-1');
      });
      expect(recvBystander.join('')).not.toContain('dm-live-1');

      reqRecipient.destroy();
      reqBystander.destroy();
    } finally {
      await runtime.close();
    }
  });
});

// 轮询等待条件成立（避免依赖具体时序）。
async function vi_waitFor(predicate: () => boolean, timeoutMs = 4000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  if (!predicate()) {
    throw new Error('condition not met within timeout');
  }
}
