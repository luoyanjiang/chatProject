import { describe, expect, it } from 'vitest';
import type { PostgresQueryClient, PostgresQueryResult } from './postgresResourceRepository';
import {
  type AssistantConversationStore,
  MemoryAssistantConversationStore,
  PostgresAssistantConversationStore,
  deriveConversationTitle,
} from './assistantConversationStore';

let clock = 0;
const nextNow = () => {
  clock += 1;
  return `2026-07-09T00:00:${String(clock).padStart(2, '0')}.000Z`;
};

const seedConversation = async (store: AssistantConversationStore, actor: string, id: string, title = '你好世界') =>
  store.ensureConversation(actor, id, { title, agentId: 'agent-1' });

describe('deriveConversationTitle', () => {
  it('折叠空白并截断长文本', () => {
    expect(deriveConversationTitle('  hello   world  ')).toBe('hello world');
    expect(deriveConversationTitle('')).toBe('新对话');
    expect(deriveConversationTitle('x'.repeat(80))).toHaveLength(61); // 60 + 省略号
  });
});

describe('MemoryAssistantConversationStore', () => {
  it('按 actor 隔离：A 看不到 B 的会话', async () => {
    const store = new MemoryAssistantConversationStore({ now: nextNow });
    await seedConversation(store, 'alice', 'c1');
    await seedConversation(store, 'bob', 'c2');
    expect((await store.listConversations('alice')).map((c) => c.id)).toEqual(['c1']);
    expect((await store.listConversations('bob')).map((c) => c.id)).toEqual(['c2']);
    expect(await store.getConversation('alice', 'c2')).toBeNull();
  });

  it('ensureConversation 幂等：重复调用不覆盖', async () => {
    const store = new MemoryAssistantConversationStore({ now: nextNow });
    const first = await store.ensureConversation('alice', 'c1', { title: '原标题' });
    const again = await store.ensureConversation('alice', 'c1', { title: '新标题' });
    expect(again.title).toBe('原标题');
    expect(again.createdAt).toBe(first.createdAt);
  });

  it('appendMessage 更新 lastMessageAt 并影响排序', async () => {
    const store = new MemoryAssistantConversationStore({ now: nextNow });
    await seedConversation(store, 'alice', 'c1');
    await seedConversation(store, 'alice', 'c2');
    await store.appendMessage('alice', { conversationId: 'c1', role: 'user', content: '晚到的消息' });
    // c1 后有消息 → 排最前
    expect((await store.listConversations('alice')).map((c) => c.id)).toEqual(['c1', 'c2']);
    const messages = await store.listMessages('alice', 'c1');
    expect(messages).toHaveLength(1);
    expect(messages[0].role).toBe('user');
  });

  it('归档后默认列表隐藏，includeArchived 才可见', async () => {
    const store = new MemoryAssistantConversationStore({ now: nextNow });
    await seedConversation(store, 'alice', 'c1');
    await store.setArchived('alice', 'c1', true);
    expect(await store.listConversations('alice')).toHaveLength(0);
    expect(await store.listConversations('alice', { includeArchived: true })).toHaveLength(1);
  });

  it('rename 与 delete', async () => {
    const store = new MemoryAssistantConversationStore({ now: nextNow });
    await seedConversation(store, 'alice', 'c1');
    const renamed = await store.renameConversation('alice', 'c1', '改名了');
    expect(renamed?.title).toBe('改名了');
    expect(await store.deleteConversation('alice', 'c1')).toBe(true);
    expect(await store.getConversation('alice', 'c1')).toBeNull();
  });

  it('对不存在会话 appendMessage 抛错（须先 ensure）', async () => {
    const store = new MemoryAssistantConversationStore({ now: nextNow });
    await expect(store.appendMessage('alice', { conversationId: 'ghost', role: 'user', content: 'x' })).rejects.toThrow();
  });
});

// 记录型假 client：验证 Postgres 实现始终带 tenant + actor 参数
class RecordingQueryClient implements PostgresQueryClient {
  readonly calls: { sql: string; params?: unknown[] }[] = [];
  private readonly responder: (sql: string, params?: unknown[]) => unknown[];

  constructor(responder: (sql: string, params?: unknown[]) => unknown[] = () => []) {
    this.responder = responder;
  }

  async query<Row = unknown>(sql: string, params?: unknown[]): Promise<PostgresQueryResult<Row>> {
    this.calls.push({ sql, params });
    return { rows: this.responder(sql, params) as Row[] };
  }
}

describe('PostgresAssistantConversationStore', () => {
  it('listConversations 带 tenant/actor/includeArchived 参数', async () => {
    const client = new RecordingQueryClient((sql) =>
      sql.includes('SELECT')
        ? [
            {
              conversation_id: 'c1',
              title: 't',
              agent_id: 'a1',
              archived: false,
              created_at: new Date('2026-07-09T00:00:00Z'),
              updated_at: new Date('2026-07-09T00:00:01Z'),
              last_message_at: null,
            },
          ]
        : [],
    );
    const store = new PostgresAssistantConversationStore({ client, tenantId: 'tenant-x', now: nextNow });
    const rows = await store.listConversations('alice');
    expect(rows).toEqual([
      {
        id: 'c1',
        title: 't',
        agentId: 'a1',
        archived: false,
        createdAt: '2026-07-09T00:00:00.000Z',
        updatedAt: '2026-07-09T00:00:01.000Z',
        lastMessageAt: undefined,
      },
    ]);
    expect(client.calls[0].params).toEqual(['tenant-x', 'alice', false]);
  });

  it('appendMessage 先插消息再更新会话 last_message_at', async () => {
    const client = new RecordingQueryClient();
    const store = new PostgresAssistantConversationStore({ client, tenantId: 'tenant-x', now: () => '2026-07-09T00:00:05.000Z' });
    const message = await store.appendMessage('alice', {
      conversationId: 'c1',
      role: 'assistant',
      content: '答复',
      executionId: 'exec-1',
      id: 'm1',
    });
    expect(message).toEqual({
      id: 'm1',
      conversationId: 'c1',
      role: 'assistant',
      content: '答复',
      executionId: 'exec-1',
      createdAt: '2026-07-09T00:00:05.000Z',
    });
    expect(client.calls).toHaveLength(2);
    expect(client.calls[0].sql).toContain('INSERT INTO assistant_messages');
    expect(client.calls[0].params).toEqual([
      'tenant-x',
      'alice',
      'c1',
      'm1',
      'assistant',
      '答复',
      'exec-1',
      '2026-07-09T00:00:05.000Z',
    ]);
    expect(client.calls[1].sql).toContain('UPDATE assistant_conversations');
  });
});
