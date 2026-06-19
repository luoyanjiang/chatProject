import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RedisClientType } from 'redis';
import {
  createIdempotencyStore,
  PassthroughIdempotencyStore,
  RedisIdempotencyStore,
} from './webhookIdempotency';

describe('webhook idempotency store', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('marks Redis webhook ids with NX and a 24 hour TTL', async () => {
    const calls: Array<{ key: string; options: { EX?: number; NX?: boolean }; value: string }> = [];
    const store = new RedisIdempotencyStore({
      set: async (key: unknown, value: unknown, options: unknown) => {
        calls.push({
          key: String(key),
          options: options as { EX?: number; NX?: boolean },
          value: String(value),
        });

        return 'OK';
      },
    } as unknown as RedisClientType);

    await expect(store.markIfAbsent('evt-agenthub-1')).resolves.toBe(true);
    expect(calls).toEqual([
      {
        key: 'nexaos:webhook:seen:evt-agenthub-1',
        options: { NX: true, EX: 86_400 },
        value: '1',
      },
    ]);
  });

  it('returns false when Redis reports that the webhook id already exists', async () => {
    const store = new RedisIdempotencyStore({
      set: async () => null,
    } as unknown as RedisClientType);

    await expect(store.markIfAbsent('evt-agenthub-duplicate')).resolves.toBe(false);
  });

  it('falls back to passthrough when REDIS_URL is not configured', async () => {
    const previousRedisUrl = process.env.REDIS_URL;
    delete process.env.REDIS_URL;
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const store = await createIdempotencyStore();

    expect(store).toBeInstanceOf(PassthroughIdempotencyStore);
    await expect(store.markIfAbsent('evt-agenthub-1')).resolves.toBe(true);
    expect(warnSpy).toHaveBeenCalledWith('[warn] REDIS_URL not set, webhook idempotency disabled');

    if (previousRedisUrl === undefined) {
      delete process.env.REDIS_URL;
    } else {
      process.env.REDIS_URL = previousRedisUrl;
    }
  });
});
