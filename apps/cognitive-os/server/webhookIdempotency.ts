import { createClient, type RedisClientType } from 'redis';

export interface WebhookIdempotencyStore {
  markIfAbsent(id: string, ttlSeconds?: number): Promise<boolean>;
}

export class RedisIdempotencyStore implements WebhookIdempotencyStore {
  private readonly TTL_SECONDS = 86_400;
  private readonly redis: RedisClientType;

  constructor(redis: RedisClientType) {
    this.redis = redis;
  }

  async markIfAbsent(id: string, ttlSeconds = this.TTL_SECONDS): Promise<boolean> {
    const key = `nexaos:webhook:seen:${id}`;
    const result = await this.redis.set(key, '1', { NX: true, EX: ttlSeconds });

    return result === 'OK';
  }
}

export class PassthroughIdempotencyStore implements WebhookIdempotencyStore {
  async markIfAbsent(_id: string): Promise<boolean> {
    void _id;

    return true;
  }
}

export async function createIdempotencyStore(): Promise<WebhookIdempotencyStore> {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    console.warn('[warn] REDIS_URL not set, webhook idempotency disabled');

    return new PassthroughIdempotencyStore();
  }

  try {
    const client = createClient({ url: redisUrl }) as RedisClientType;
    await client.connect();

    return new RedisIdempotencyStore(client);
  } catch (err) {
    console.warn('[warn] Redis unavailable, webhook idempotency disabled — duplicates may occur', err);

    return new PassthroughIdempotencyStore();
  }
}
