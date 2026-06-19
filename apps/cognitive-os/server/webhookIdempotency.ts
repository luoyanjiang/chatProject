import { createClient, type RedisClientType } from 'redis';

export interface WebhookIdempotencyStore {
  markIfAbsent(id: string, ttlSeconds?: number): Promise<boolean>;
}

type RedisSetClient = Pick<RedisClientType, 'set'>;

const defaultWebhookIdempotencyTtlSeconds = 86_400;

const redisKeyForWebhookId = (id: string) => `nexaos:webhook:seen:${id}`;

export class RedisIdempotencyStore implements WebhookIdempotencyStore {
  private readonly redis: RedisSetClient;
  private readonly ttlSeconds: number;

  constructor(redis: RedisSetClient, ttlSeconds = defaultWebhookIdempotencyTtlSeconds) {
    this.redis = redis;
    this.ttlSeconds = ttlSeconds;
  }

  async markIfAbsent(id: string, ttlSeconds = this.ttlSeconds): Promise<boolean> {
    const result = await this.redis.set(redisKeyForWebhookId(id), '1', { NX: true, EX: ttlSeconds });

    return result === 'OK';
  }
}

export class PassthroughIdempotencyStore implements WebhookIdempotencyStore {
  async markIfAbsent(): Promise<boolean> {
    return true;
  }
}

export interface InitWebhookIdempotencyStoreOptions {
  logger?: Pick<Console, 'warn'>;
  redisUrl?: string;
}

export async function initWebhookIdempotencyStore({
  logger = console,
  redisUrl = process.env.REDIS_URL,
}: InitWebhookIdempotencyStoreOptions = {}): Promise<WebhookIdempotencyStore> {
  if (!redisUrl?.trim()) {
    logger.warn('[warn] REDIS_URL not set, webhook idempotency disabled');

    return new PassthroughIdempotencyStore();
  }

  try {
    const client = createClient({ url: redisUrl });
    await client.connect();

    return new RedisIdempotencyStore(client as RedisSetClient);
  } catch (error) {
    logger.warn('[warn] Redis unavailable, webhook idempotency disabled - duplicates may occur', error);

    return new PassthroughIdempotencyStore();
  }
}
