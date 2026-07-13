import { describe, expect, it } from 'vitest';

import { createInMemoryPresenceRegistry } from './presenceRegistry';

describe('createInMemoryPresenceRegistry', () => {
  it('首次心跳视为变化（新上线），重复同状态心跳不算变化', () => {
    const registry = createInMemoryPresenceRegistry(30_000);
    expect(registry.heartbeat('ws', 'u1', 'online', 1_000).changed).toBe(true);
    expect(registry.heartbeat('ws', 'u1', 'online', 2_000).changed).toBe(false);
  });

  it('状态切换（online→away）算变化', () => {
    const registry = createInMemoryPresenceRegistry(30_000);
    registry.heartbeat('ws', 'u1', 'online', 1_000);
    expect(registry.heartbeat('ws', 'u1', 'away', 2_000).changed).toBe(true);
  });

  it('超过 TTL 未心跳视为离线（快照剔除），再心跳算重新上线', () => {
    const registry = createInMemoryPresenceRegistry(30_000);
    registry.heartbeat('ws', 'u1', 'online', 1_000);
    expect(registry.snapshot('ws', 10_000).map((e) => e.userId)).toEqual(['u1']);
    // 1_000 + 30_000 = 31_000 之后过期
    expect(registry.snapshot('ws', 40_000)).toEqual([]);
    expect(registry.heartbeat('ws', 'u1', 'online', 40_000).changed).toBe(true);
  });

  it('snapshot 只按 workspace 返回未过期用户', () => {
    const registry = createInMemoryPresenceRegistry(30_000);
    registry.heartbeat('ws1', 'a', 'online', 1_000);
    registry.heartbeat('ws1', 'b', 'away', 1_000);
    registry.heartbeat('ws2', 'c', 'online', 1_000);
    expect(registry.snapshot('ws1', 5_000).map((e) => e.userId).sort()).toEqual(['a', 'b']);
    expect(registry.snapshot('ws2', 5_000).map((e) => e.userId)).toEqual(['c']);
    expect(registry.snapshot('ws-none', 5_000)).toEqual([]);
  });

  it('remove 显式移除并报告原是否在场', () => {
    const registry = createInMemoryPresenceRegistry(30_000);
    registry.heartbeat('ws', 'u1', 'online', 1_000);
    expect(registry.remove('ws', 'u1')).toBe(true);
    expect(registry.remove('ws', 'u1')).toBe(false);
    expect(registry.snapshot('ws', 2_000)).toEqual([]);
  });

  it('sweepExpired 清理过期条目并返回 (workspaceId, userId)', () => {
    const registry = createInMemoryPresenceRegistry(30_000);
    registry.heartbeat('ws1', 'stale', 'online', 1_000);
    registry.heartbeat('ws1', 'fresh', 'online', 20_000);
    const swept = registry.sweepExpired(35_000);
    expect(swept).toEqual([{ workspaceId: 'ws1', userId: 'stale' }]);
    expect(registry.snapshot('ws1', 35_000).map((e) => e.userId)).toEqual(['fresh']);
  });
});
