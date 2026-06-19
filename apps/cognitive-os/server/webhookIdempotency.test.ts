import { describe, expect, it } from 'vitest';
import {
  initWebhookIdempotencyStore,
  PassthroughIdempotencyStore,
  RedisIdempotencyStore,
} from './webhookIdempotency';

describe('webhook idempotency store', () => {
  it('marks Redis webhook ids with NX and a 24 hour TTL', async () => {
    const calls: Array<{ key: string; options: { EX?: number; NX?: boolean }; value: string }> = [];
    const store = new RedisIdempotencyStore({
      set: async (key, value, options) => {
        calls.push({
          key: String(key),
          options: options as { EX?: number; NX?: boolean },
          value: String(value),
        });

        return 'OK';
      },
    });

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
    });

    await expect(store.markIfAbsent('evt-agenthub-duplicate')).resolves.toBe(false);
  });

  it('falls back to passthrough when REDIS_URL is not configured', async () => {
    const warnings: unknown[][] = [];
    const store = await initWebhookIdempotencyStore({
      logger: {
        warn: (...args: unknown[]) => warnings.push(args),
      },
      redisUrl: '',
    });

    expect(store).toBeInstanceOf(PassthroughIdempotencyStore);
    await expect(store.markIfAbsent('evt-agenthub-1')).resolves.toBe(true);
    expect(warnings[0]?.[0]).toBe('[warn] REDIS_URL not set, webhook idempotency disabled');
  });
});
