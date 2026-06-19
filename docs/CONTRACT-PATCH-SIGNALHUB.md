# SignalHub 契约补丁交接文档

> 版本：2026-06-19（修订 r2）
> 适用仓库：`luoyanjiang/chatproject`  
> 关联接口契约：`apps/cognitive-os/server/nexaosWebhooks.ts`  
> 待落实补丁：**P-3**（AgentHub webhook id 幂等去重）

---

## P-3 — AgentHub Webhook `id` 幂等去重

### 背景

AgentHub 通过 Temporal Activity 将执行状态变更以 webhook 推送给 SignalHub
（路径：`POST /api/webhooks/agenthub`）。

**关键约定**：AgentHub 生成的 `id` 字段是**内容派生的 SHA256 前缀**，
而非 `randomUUID()`。这意味着：

- 同一次 Temporal Activity 因超时/失败**重试时，`id` 值不变**
- SignalHub 若不做去重，将对同一逻辑事件重复触发 Slack 通知 / Jira 工单

当前 `nexaosWebhooks.ts` 中已有 TODO 注释：

```typescript
// NOTE: AgentHub's id field is content-derived (SHA256 prefix), not randomUUID.
// TODO: persist seen ids in Redis/DB for production dedup. Currently accepts duplicates.
```

本补丁要求将 TODO 落地为真实实现。

---

### 实现方案

#### 1. 接口定义

在 `apps/cognitive-os/server/` 中新建 `webhookIdempotency.ts`：

```typescript
export interface WebhookIdempotencyStore {
  /**
   * 尝试标记 id 为"已处理"。
   * @returns true  — 首次见到此 id，调用方应继续处理
   * @returns false — id 已存在，调用方应静默丢弃（返回 200，不重复触发业务逻辑）
   */
  markIfAbsent(id: string, ttlSeconds?: number): Promise<boolean>;
}
```

#### 2. Redis 实现

```typescript
import { createClient, RedisClientType } from 'redis';

export class RedisIdempotencyStore implements WebhookIdempotencyStore {
  private readonly TTL_SECONDS = 86400; // 24 小时

  constructor(private readonly redis: RedisClientType) {}

  async markIfAbsent(id: string, ttlSeconds = this.TTL_SECONDS): Promise<boolean> {
    const key = `nexaos:webhook:seen:${id}`;
    // SET key 1 NX EX ttl — 仅在 key 不存在时设置，原子操作
    const result = await this.redis.set(key, '1', { NX: true, EX: ttlSeconds });
    return result === 'OK'; // OK = 首次，null = 已存在
  }
}
```

#### 3. 降级策略（Redis 不可用时）

```typescript
export class PassthroughIdempotencyStore implements WebhookIdempotencyStore {
  async markIfAbsent(_id: string): Promise<boolean> {
    // 无存储，始终放行；上游 Temporal 保证 at-least-once，业务需容忍极低概率重复
    return true;
  }
}
```

启动时若 Redis 连接失败，**使用 `PassthroughIdempotencyStore` 降级而非崩溃**。
降级时打印警告日志：

```
[warn] Redis unavailable, webhook idempotency disabled — duplicates may occur
```

#### 4. 集成到 `nexaosWebhooks.ts`

在 `handleAgentHubWebhook` 函数中，**HMAC 验证通过后、业务逻辑执行前**插入去重检查：

```typescript
async function handleAgentHubWebhook(req: Request, res: Response) {
  // 1. HMAC 验证（已有）
  const rawBody = (req as any).rawBody as Buffer;
  if (!verifyAgentHubSignature(rawBody, req.headers['x-agenthub-signature'] as string)) {
    return res.status(401).json({ error: 'invalid signature' });
  }

  const payload = req.body;
  const webhookId: string | undefined = payload?.id;

  // 2. 幂等去重（新增）
  if (webhookId) {
    const isNew = await idempotencyStore.markIfAbsent(webhookId);
    if (!isNew) {
      // 重复投递，静默丢弃
      return res.status(200).json({ ok: true, deduplicated: true });
    }
  }

  // 3. 业务逻辑（已有，继续执行）
  const { event, data } = payload;
  // ... 原有 Slack / Jira 扇出逻辑 ...
}
```

> `idempotencyStore` 在模块顶层初始化，启动时注入 Redis 实例或降级实现。

#### 5. 初始化示例

```typescript
import { createClient } from 'redis';
import { RedisIdempotencyStore, PassthroughIdempotencyStore } from './webhookIdempotency';

let idempotencyStore: WebhookIdempotencyStore;

async function initIdempotencyStore(): Promise<WebhookIdempotencyStore> {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    console.warn('[warn] REDIS_URL not set, webhook idempotency disabled');
    return new PassthroughIdempotencyStore();
  }
  try {
    const client = createClient({ url: redisUrl }) as any;
    await client.connect();
    return new RedisIdempotencyStore(client);
  } catch (err) {
    console.warn('[warn] Redis unavailable, webhook idempotency disabled — duplicates may occur', err);
    return new PassthroughIdempotencyStore();
  }
}
```

---

### TTL 说明

| 参数 | 值 | 理由 |
|------|----|------|
| 默认 TTL | 24 小时（86400 秒） | Temporal 最长重试窗口远低于 24h；超期后自然清理 |
| Redis key 格式 | `nexaos:webhook:seen:{id}` | 命名空间隔离，避免与其他业务 key 冲突 |

---

### AgentHub `id` 生成规则（权威说明）

> 本节已根据 AgentHub 侧 `CONTRACT-AGENTHUB.md §2.7` 及 `INTERFACE-STATUS-FOR-TRIAD.md §11` 更正。

AgentHub 生成 webhook `id` 的逻辑（`apps/runtime/src/temporal/signalhub-webhook.ts`）：

```typescript
// id = SHA256(internalEvent + JSON.stringify(payload))[:32]
// 输入：internalEvent 类型字符串 + payload 序列化内容
// 长度：32 个十六进制字符
// 不含任何时间戳
```

**关键性质**：`id` 不含时间戳，因此：

- 同一 Temporal Activity **跨分钟边界重试** → `id` 仍相同 → 去重生效
- 若含时间戳，重试跨过整分钟后 `id` 就会变化，去重失效 — AgentHub 的设计刻意避免了这一点
- **同一执行不同状态**（如 `running` → `completed`）→ payload 不同 → `id` 不同 → 两次事件均正常处理

错误理解（**勿参照**）：`SHA256(executionId + status + timestamp_truncated_to_minute)[:16]`  
↑ 含时间戳、长度 16、输入字段均错误，已作废。

---

### 接受标准

- [ ] 首次收到 `id=abc123` 的 webhook → 正常触发 Slack/Jira 扇出，响应 `{ok: true}`
- [ ] 再次收到 `id=abc123`（Temporal 重试）→ 响应 `{ok: true, deduplicated: true}`，**不**重复触发扇出
- [ ] 跨分钟边界的重试仍使用相同 `id`（因不含时间戳），去重不失效
- [ ] Redis 不可用时，服务正常启动，打印降级警告，webhook 仍被处理（可能重复，业务容忍）
- [ ] `id` 字段缺失的 webhook（理论上不应发生）→ 跳过去重检查，正常处理
- [ ] Redis key TTL 为 24 小时，过期后相同 `id` 重新视为新事件

---

### 环境变量

| 变量 | 说明 | 是否必填 |
|------|------|---------|
| `REDIS_URL` | Redis 连接串，如 `redis://localhost:6379` | 否（缺省则降级） |

---

## 与 AgentHub 侧约定

- AgentHub `id` 生成规则（内容派生 SHA256 前缀，不含时间戳，长度 32）已确认，**AgentHub 侧无需改动**
- 若 SignalHub 团队需要 AgentHub 在 webhook body 中额外携带字段以辅助去重，
  请将需求发回给 AgentHub 负责人确认后再实施
- **`cancelled`** 状态已在 `nexaosWebhooks.ts` 中处理（Slack 通知，不建 Jira），本补丁无需改动该逻辑
