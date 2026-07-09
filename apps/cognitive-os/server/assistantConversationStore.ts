import { randomUUID } from 'node:crypto';
import type { PostgresQueryClient } from './postgresResourceRepository';

/**
 * 个人工作区 AI 助理 —— 会话/消息持久化仓（P1 会话资产化）。
 *
 * 会话是【按 actor 的个人私有数据】，不属于工作区快照（那是工作区级共享文档）。故独立成表
 * assistant_conversations / assistant_messages（迁移 015），一切读写强制带 actor，实现按主体隔离
 * （dev-principles §2）。Postgres 为生产实现；Memory 兜底用于 snapshot/memory 模式与单测。
 */

export interface AssistantConversation {
  id: string;
  title: string;
  agentId?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  lastMessageAt?: string;
}

export type AssistantMessageRole = 'user' | 'assistant';

export interface AssistantMessage {
  id: string;
  conversationId: string;
  role: AssistantMessageRole;
  content: string;
  executionId?: string;
  createdAt: string;
}

export interface AppendAssistantMessageInput {
  conversationId: string;
  role: AssistantMessageRole;
  content: string;
  executionId?: string;
  /** 幂等/可控 id；缺省自动生成。 */
  id?: string;
}

export interface EnsureConversationSeed {
  title: string;
  agentId?: string;
}

export interface AssistantConversationStore {
  listConversations(actor: string, options?: { includeArchived?: boolean }): Promise<AssistantConversation[]>;
  getConversation(actor: string, conversationId: string): Promise<AssistantConversation | null>;
  /** 存在则返回既有；不存在则以 seed 创建。用于首条消息时惰性建会话。 */
  ensureConversation(actor: string, conversationId: string, seed: EnsureConversationSeed): Promise<AssistantConversation>;
  renameConversation(actor: string, conversationId: string, title: string): Promise<AssistantConversation | null>;
  setArchived(actor: string, conversationId: string, archived: boolean): Promise<AssistantConversation | null>;
  deleteConversation(actor: string, conversationId: string): Promise<boolean>;
  listMessages(actor: string, conversationId: string): Promise<AssistantMessage[]>;
  appendMessage(actor: string, input: AppendAssistantMessageInput): Promise<AssistantMessage>;
}

const truncateTitle = (value: string, max = 60): string => {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return '新对话';
  }
  return normalized.length > max ? `${normalized.slice(0, max)}…` : normalized;
};

/** 派生默认标题（首条用户消息）。导出以便 BFF 复用。 */
export const deriveConversationTitle = (firstMessage: string): string => truncateTitle(firstMessage);

// ─────────────────────────────── Memory ───────────────────────────────

interface MemoryConversationRecord extends AssistantConversation {
  messages: AssistantMessage[];
}

/** 内存实现：snapshot/memory 模式与单测用。按 actor 分桶。 */
export class MemoryAssistantConversationStore implements AssistantConversationStore {
  private readonly byActor = new Map<string, Map<string, MemoryConversationRecord>>();
  private readonly now: () => string;

  constructor(options: { now?: () => string } = {}) {
    this.now = options.now ?? (() => new Date().toISOString());
  }

  private bucket(actor: string): Map<string, MemoryConversationRecord> {
    let bucket = this.byActor.get(actor);
    if (!bucket) {
      bucket = new Map();
      this.byActor.set(actor, bucket);
    }
    return bucket;
  }

  private toConversation(record: MemoryConversationRecord): AssistantConversation {
    const { messages: _messages, ...conversation } = record;
    return { ...conversation };
  }

  async listConversations(actor: string, options: { includeArchived?: boolean } = {}): Promise<AssistantConversation[]> {
    const records = [...this.bucket(actor).values()].filter(
      (record) => options.includeArchived || !record.archived,
    );
    records.sort((a, b) => {
      const aKey = a.lastMessageAt ?? a.updatedAt;
      const bKey = b.lastMessageAt ?? b.updatedAt;
      return bKey.localeCompare(aKey);
    });
    return records.map((record) => this.toConversation(record));
  }

  async getConversation(actor: string, conversationId: string): Promise<AssistantConversation | null> {
    const record = this.bucket(actor).get(conversationId);
    return record ? this.toConversation(record) : null;
  }

  async ensureConversation(
    actor: string,
    conversationId: string,
    seed: EnsureConversationSeed,
  ): Promise<AssistantConversation> {
    const bucket = this.bucket(actor);
    const existing = bucket.get(conversationId);
    if (existing) {
      return this.toConversation(existing);
    }
    const timestamp = this.now();
    const record: MemoryConversationRecord = {
      id: conversationId,
      title: truncateTitle(seed.title),
      agentId: seed.agentId,
      archived: false,
      createdAt: timestamp,
      updatedAt: timestamp,
      lastMessageAt: undefined,
      messages: [],
    };
    bucket.set(conversationId, record);
    return this.toConversation(record);
  }

  async renameConversation(actor: string, conversationId: string, title: string): Promise<AssistantConversation | null> {
    const record = this.bucket(actor).get(conversationId);
    if (!record) {
      return null;
    }
    record.title = truncateTitle(title);
    record.updatedAt = this.now();
    return this.toConversation(record);
  }

  async setArchived(actor: string, conversationId: string, archived: boolean): Promise<AssistantConversation | null> {
    const record = this.bucket(actor).get(conversationId);
    if (!record) {
      return null;
    }
    record.archived = archived;
    record.updatedAt = this.now();
    return this.toConversation(record);
  }

  async deleteConversation(actor: string, conversationId: string): Promise<boolean> {
    return this.bucket(actor).delete(conversationId);
  }

  async listMessages(actor: string, conversationId: string): Promise<AssistantMessage[]> {
    const record = this.bucket(actor).get(conversationId);
    return record ? record.messages.map((message) => ({ ...message })) : [];
  }

  async appendMessage(actor: string, input: AppendAssistantMessageInput): Promise<AssistantMessage> {
    const record = this.bucket(actor).get(input.conversationId);
    if (!record) {
      throw new Error(`会话不存在：${input.conversationId}`);
    }
    const timestamp = this.now();
    const message: AssistantMessage = {
      id: input.id ?? randomUUID(),
      conversationId: input.conversationId,
      role: input.role,
      content: input.content,
      executionId: input.executionId,
      createdAt: timestamp,
    };
    record.messages.push(message);
    record.lastMessageAt = timestamp;
    record.updatedAt = timestamp;
    return { ...message };
  }
}

// ─────────────────────────────── Postgres ───────────────────────────────

interface ConversationRow {
  conversation_id: string;
  title: string;
  agent_id: string | null;
  archived: boolean;
  created_at: unknown;
  updated_at: unknown;
  last_message_at: unknown;
}

interface MessageRow {
  message_id: string;
  conversation_id: string;
  role: string;
  content: string;
  execution_id: string | null;
  created_at: unknown;
}

const toIso = (value: unknown): string => {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
};

const mapConversationRow = (row: ConversationRow): AssistantConversation => ({
  id: row.conversation_id,
  title: row.title,
  agentId: row.agent_id ?? undefined,
  archived: Boolean(row.archived),
  createdAt: toIso(row.created_at),
  updatedAt: toIso(row.updated_at),
  lastMessageAt: row.last_message_at == null ? undefined : toIso(row.last_message_at),
});

const mapMessageRow = (row: MessageRow): AssistantMessage => ({
  id: row.message_id,
  conversationId: row.conversation_id,
  role: row.role === 'assistant' ? 'assistant' : 'user',
  content: row.content,
  executionId: row.execution_id ?? undefined,
  createdAt: toIso(row.created_at),
});

export class PostgresAssistantConversationStore implements AssistantConversationStore {
  private readonly client: PostgresQueryClient;
  private readonly tenantId: string;
  private readonly now: () => string;

  constructor(options: { client: PostgresQueryClient; tenantId: string; now?: () => string }) {
    this.client = options.client;
    this.tenantId = options.tenantId;
    this.now = options.now ?? (() => new Date().toISOString());
  }

  async listConversations(actor: string, options: { includeArchived?: boolean } = {}): Promise<AssistantConversation[]> {
    const result = await this.client.query<ConversationRow>(
      `SELECT conversation_id, title, agent_id, archived, created_at, updated_at, last_message_at
       FROM assistant_conversations
       WHERE tenant_id = $1 AND actor = $2 AND ($3 OR archived = false)
       ORDER BY COALESCE(last_message_at, updated_at) DESC`,
      [this.tenantId, actor, options.includeArchived ?? false],
    );
    return result.rows.map(mapConversationRow);
  }

  async getConversation(actor: string, conversationId: string): Promise<AssistantConversation | null> {
    const result = await this.client.query<ConversationRow>(
      `SELECT conversation_id, title, agent_id, archived, created_at, updated_at, last_message_at
       FROM assistant_conversations
       WHERE tenant_id = $1 AND actor = $2 AND conversation_id = $3`,
      [this.tenantId, actor, conversationId],
    );
    const row = result.rows[0];
    return row ? mapConversationRow(row) : null;
  }

  async ensureConversation(
    actor: string,
    conversationId: string,
    seed: EnsureConversationSeed,
  ): Promise<AssistantConversation> {
    const timestamp = this.now();
    await this.client.query(
      `INSERT INTO assistant_conversations
         (tenant_id, actor, conversation_id, title, agent_id, archived, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, false, $6, $6)
       ON CONFLICT (tenant_id, actor, conversation_id) DO NOTHING`,
      [this.tenantId, actor, conversationId, truncateTitle(seed.title), seed.agentId ?? null, timestamp],
    );
    const conversation = await this.getConversation(actor, conversationId);
    if (!conversation) {
      throw new Error(`会话创建失败：${conversationId}`);
    }
    return conversation;
  }

  async renameConversation(actor: string, conversationId: string, title: string): Promise<AssistantConversation | null> {
    const result = await this.client.query<ConversationRow>(
      `UPDATE assistant_conversations
       SET title = $4, updated_at = $5
       WHERE tenant_id = $1 AND actor = $2 AND conversation_id = $3
       RETURNING conversation_id, title, agent_id, archived, created_at, updated_at, last_message_at`,
      [this.tenantId, actor, conversationId, truncateTitle(title), this.now()],
    );
    const row = result.rows[0];
    return row ? mapConversationRow(row) : null;
  }

  async setArchived(actor: string, conversationId: string, archived: boolean): Promise<AssistantConversation | null> {
    const result = await this.client.query<ConversationRow>(
      `UPDATE assistant_conversations
       SET archived = $4, updated_at = $5
       WHERE tenant_id = $1 AND actor = $2 AND conversation_id = $3
       RETURNING conversation_id, title, agent_id, archived, created_at, updated_at, last_message_at`,
      [this.tenantId, actor, conversationId, archived, this.now()],
    );
    const row = result.rows[0];
    return row ? mapConversationRow(row) : null;
  }

  async deleteConversation(actor: string, conversationId: string): Promise<boolean> {
    await this.client.query(
      `DELETE FROM assistant_messages
       WHERE tenant_id = $1 AND actor = $2 AND conversation_id = $3`,
      [this.tenantId, actor, conversationId],
    );
    const result = await this.client.query(
      `DELETE FROM assistant_conversations
       WHERE tenant_id = $1 AND actor = $2 AND conversation_id = $3`,
      [this.tenantId, actor, conversationId],
    );
    // pg 返回 rowCount，但接口未暴露；以再次查询是否存在判定
    const stillThere = await this.getConversation(actor, conversationId);
    return stillThere === null && result !== undefined;
  }

  async listMessages(actor: string, conversationId: string): Promise<AssistantMessage[]> {
    const result = await this.client.query<MessageRow>(
      `SELECT message_id, conversation_id, role, content, execution_id, created_at
       FROM assistant_messages
       WHERE tenant_id = $1 AND actor = $2 AND conversation_id = $3
       ORDER BY created_at ASC, message_id ASC`,
      [this.tenantId, actor, conversationId],
    );
    return result.rows.map(mapMessageRow);
  }

  async appendMessage(actor: string, input: AppendAssistantMessageInput): Promise<AssistantMessage> {
    const timestamp = this.now();
    const messageId = input.id ?? randomUUID();
    await this.client.query(
      `INSERT INTO assistant_messages
         (tenant_id, actor, conversation_id, message_id, role, content, execution_id, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [this.tenantId, actor, input.conversationId, messageId, input.role, input.content, input.executionId ?? null, timestamp],
    );
    await this.client.query(
      `UPDATE assistant_conversations
       SET last_message_at = $4, updated_at = $4
       WHERE tenant_id = $1 AND actor = $2 AND conversation_id = $3`,
      [this.tenantId, actor, input.conversationId, timestamp],
    );
    return {
      id: messageId,
      conversationId: input.conversationId,
      role: input.role,
      content: input.content,
      executionId: input.executionId,
      createdAt: timestamp,
    };
  }
}
