import { useCallback, useEffect, useRef, useState } from 'react';
import { cognitiveOsApiMode } from '../app/appRuntime';
import {
  type AssistantAgent,
  type AssistantConversation,
  AssistantRequestError,
  archiveAssistantConversation,
  createAssistantExecution,
  deleteAssistantConversation,
  fetchAssistantResult,
  listAssistantAgents,
  listAssistantConversationMessages,
  listAssistantConversations,
  renameAssistantConversation,
  streamAssistantExecution,
} from '../domain/assistantApiClient';
import { formatChannelMessageRichTextBody } from './channelMessageRichTextModel';

/**
 * 个人工作区「AI 助理」视图（P1：会话资产化）。左侧会话列表（新建/选择/重命名/归档/删除），
 * 右侧多轮流式对话。会话与消息落库于 SignalHub（按 actor 隔离，刷新/换设备不丢）；助手回复由
 * 服务端 SSE tap 权威落库。与频道 ai_insight 卡片分工：此处同步、流式、仅本人可见。
 */

interface AssistantChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

// 浏览器运行时可用 crypto.randomUUID（非 Workflow 沙箱）
const newConversationId = () =>
  `conv-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;

export interface AssistantViewChannel {
  id: string;
  name: string;
}

export function AssistantView({
  actorId,
  channels,
  onForwardToChannel,
  onCrystallizeToDocument,
  currentChannelContext,
}: {
  actorId: string;
  channels?: AssistantViewChannel[];
  onForwardToChannel?: (channelId: string, content: string) => Promise<void>;
  onCrystallizeToDocument?: (content: string) => Promise<{ documentTitle: string; channelName: string } | null>;
  currentChannelContext?: { channelName: string; contextText: string };
}) {
  // base 由 app 层解析（domain 客户端不碰 import.meta）：'backend' 模式才有真实 HTTP 后端。
  const base = cognitiveOsApiMode.mode === 'backend' ? cognitiveOsApiMode.backendBaseUrl ?? '' : null;
  const available = base !== null;

  const [agents, setAgents] = useState<AssistantAgent[]>([]);
  const [agentsLoading, setAgentsLoading] = useState(true);
  const [agentsError, setAgentsError] = useState<string | null>(null);
  const [agentId, setAgentId] = useState('');

  const [conversations, setConversations] = useState<AssistantConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editingTitle, setEditingTitle] = useState('');

  const [messages, setMessages] = useState<AssistantChatTurn[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // P2①：引用到频道
  const canForward = Boolean(onForwardToChannel && channels && channels.length > 0);
  const [forwardChannelId, setForwardChannelId] = useState('');
  const [forwardNote, setForwardNote] = useState<string | null>(null);

  // P2③：沉淀为文档（二次确认）
  const canCrystallize = Boolean(onCrystallizeToDocument);
  const [crystallizeConfirmIndex, setCrystallizeConfirmIndex] = useState<number | null>(null);
  const [crystallizeNote, setCrystallizeNote] = useState<string | null>(null);
  useEffect(() => {
    if (channels && channels.length > 0) {
      setForwardChannelId((current) => current || channels[0].id);
    }
  }, [channels]);

  const bodyRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const refreshConversations = useCallback(async () => {
    if (base === null) {
      return;
    }
    try {
      setConversations(await listAssistantConversations(base, actorId));
    } catch {
      // 会话列表失败不阻断对话（fail-safe）
    }
  }, [base, actorId]);

  // 载入可对话 Agent + 会话列表（actor 变化时重载）
  useEffect(() => {
    if (base === null) {
      setAgentsLoading(false);
      return;
    }
    let cancelled = false;
    setAgentsLoading(true);
    setAgentsError(null);
    listAssistantAgents(base, actorId)
      .then((items) => {
        if (cancelled) {
          return;
        }
        setAgents(items);
        // 默认「自动」（空 = 由 AgentHub 意图路由）；若已选的 agent 已被删除/不在列表，回退到自动，
        // 与 AgentHub 保持一致（不再强制默认选中第一个）。
        setAgentId((current) => (current && items.some((agent) => agent.id === current) ? current : ''));
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setAgentsError((err as Error).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setAgentsLoading(false);
        }
      });
    void refreshConversations();
    return () => {
      cancelled = true;
    };
  }, [actorId, base, refreshConversations]);

  // 首次进入且无激活会话时，开一个新会话键（未落库，首条消息后才出现在列表）
  useEffect(() => {
    if (available && !activeConversationId) {
      setActiveConversationId(newConversationId());
    }
  }, [available, activeConversationId]);

  // 新消息/流式 token 到达时自动滚底
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) {
      return;
    }
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (nearBottom) {
      el.scrollTo({ top: el.scrollHeight });
    }
  }, [messages, streaming, historyLoading]);

  const startNewConversation = () => {
    abortRef.current?.abort();
    setActiveConversationId(newConversationId());
    setMessages([]);
    setStreaming('');
    setError(null);
  };

  const selectConversation = async (conversation: AssistantConversation) => {
    if (conversation.id === activeConversationId || base === null) {
      return;
    }
    abortRef.current?.abort();
    setActiveConversationId(conversation.id);
    setStreaming('');
    setError(null);
    if (conversation.agentId) {
      setAgentId(conversation.agentId);
    }
    setHistoryLoading(true);
    try {
      const stored = await listAssistantConversationMessages(base, actorId, conversation.id);
      setMessages(stored.map((m) => ({ role: m.role, content: m.content })));
    } catch {
      setMessages([]);
      setError('加载会话历史失败。');
    } finally {
      setHistoryLoading(false);
    }
  };

  const commitRename = async (conversationId: string) => {
    const title = editingTitle.trim();
    setEditingId('');
    if (base === null || !title) {
      return;
    }
    try {
      await renameAssistantConversation(base, actorId, conversationId, title);
      await refreshConversations();
    } catch {
      setError('重命名失败。');
    }
  };

  const archive = async (conversationId: string) => {
    if (base === null) {
      return;
    }
    try {
      await archiveAssistantConversation(base, actorId, conversationId, true);
      if (conversationId === activeConversationId) {
        startNewConversation();
      }
      await refreshConversations();
    } catch {
      setError('归档失败。');
    }
  };

  const remove = async (conversationId: string) => {
    if (base === null) {
      return;
    }
    try {
      await deleteAssistantConversation(base, actorId, conversationId);
      if (conversationId === activeConversationId) {
        startNewConversation();
      }
      await refreshConversations();
    } catch {
      setError('删除失败。');
    }
  };

  const send = async () => {
    const text = input.trim();
    // agentId 允许为空——空 = 自动，交由 AgentHub 意图路由选择 agent（不再强制必须选中一个）。
    if (!text || busy || base === null || !activeConversationId) {
      return;
    }
    setInput('');
    setError(null);
    setBusy(true);
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    let accumulated = '';
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const { executionId, conversationId } = await createAssistantExecution({
        baseUrl: base,
        actor: actorId,
        agentId,
        message: text,
        history,
        conversationId: activeConversationId,
      });
      const finalized = await streamAssistantExecution(
        base,
        executionId,
        actorId,
        conversationId,
        {
          onToken: (delta) => {
            accumulated += delta;
            setStreaming(accumulated);
          },
          onDone: (finalContent) => {
            setMessages((prev) => [...prev, { role: 'assistant', content: finalContent || accumulated || '（无输出）' }]);
            setStreaming('');
          },
        },
        controller.signal,
      );
      if (!finalized) {
        const fallback = await fetchAssistantResult(base, executionId, actorId).catch(() => null);
        setMessages((prev) => [...prev, { role: 'assistant', content: fallback || accumulated || '（无输出）' }]);
        setStreaming('');
      }
      // 落库已在服务端完成，刷新列表以反映新会话/标题/排序
      void refreshConversations();
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: accumulated ? `${accumulated}\n\n*（已停止生成）*` : '（已停止生成）' },
        ]);
      } else if (err instanceof AssistantRequestError && err.status === 404) {
        setError('该 Agent 不可用或不属于你的组织，请换一个再试。');
      } else {
        setError((err as Error).message || '对话失败，请稍后重试。');
      }
      setStreaming('');
    } finally {
      abortRef.current = null;
      setBusy(false);
    }
  };

  const stop = () => abortRef.current?.abort();

  const forwardMessage = async (content: string) => {
    if (!onForwardToChannel || !forwardChannelId || !content.trim()) {
      return;
    }
    const channelName = channels?.find((channel) => channel.id === forwardChannelId)?.name ?? forwardChannelId;
    try {
      await onForwardToChannel(forwardChannelId, content);
      setForwardNote(`已引用到「${channelName}」`);
    } catch {
      setForwardNote(`引用到「${channelName}」失败`);
    }
  };

  // P2②：带入当前频道最近讨论作为上下文，开一个新会话并预填提示。
  const bringInChannelContext = () => {
    if (!currentChannelContext) {
      return;
    }
    startNewConversation();
    setInput(
      `【参考频道「${currentChannelContext.channelName}」最近讨论】\n${currentChannelContext.contextText}\n\n请基于以上讨论：`,
    );
  };

  const crystallize = async (content: string) => {
    setCrystallizeConfirmIndex(null);
    if (!onCrystallizeToDocument || !content.trim()) {
      return;
    }
    try {
      const result = await onCrystallizeToDocument(content);
      setCrystallizeNote(
        result
          ? `已保存为个人文档「${result.documentTitle}」（在「${result.channelName}」的文档目录，可自行发布到其它频道）`
          : '未找到你的个人频道，无法沉淀为文档。',
      );
    } catch {
      setCrystallizeNote('沉淀为文档失败，请稍后重试。');
    }
  };

  if (!available) {
    return (
      <section className="assistant-view" aria-label="AI 助理">
        <div className="assistant-view-empty">
          <div className="assistant-view-empty-title">AI 助理暂不可用</div>
          <p>当前为本地演示模式，未连接后端。连接 SignalHub 后端后即可在个人工作区与助手对话。</p>
        </div>
      </section>
    );
  }

  return (
    <section className="assistant-view assistant-view-split" aria-label="AI 助理">
      {/* 左：会话列表 */}
      <aside className="assistant-view-conversations">
        <div className="assistant-view-conversations-head">
          <strong>我的对话</strong>
          <button type="button" className="assistant-view-new" onClick={startNewConversation} title="新建对话">
            ＋ 新对话
          </button>
        </div>
        <div className="assistant-view-conversations-list">
          {conversations.length === 0 && (
            <p className="assistant-view-conversations-empty">还没有对话。发一条消息即自动保存到这里。</p>
          )}
          {conversations.map((conversation) => (
            <div
              key={conversation.id}
              className={`assistant-view-conversation${conversation.id === activeConversationId ? ' active' : ''}`}
            >
              {editingId === conversation.id ? (
                <input
                  className="assistant-view-conversation-rename"
                  value={editingTitle}
                  autoFocus
                  onChange={(event) => setEditingTitle(event.target.value)}
                  onBlur={() => void commitRename(conversation.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      void commitRename(conversation.id);
                    } else if (event.key === 'Escape') {
                      setEditingId('');
                    }
                  }}
                />
              ) : (
                <button
                  type="button"
                  className="assistant-view-conversation-open"
                  onClick={() => void selectConversation(conversation)}
                  title={conversation.title}
                >
                  {conversation.title}
                </button>
              )}
              <div className="assistant-view-conversation-actions">
                <button
                  type="button"
                  title="重命名"
                  onClick={() => {
                    setEditingId(conversation.id);
                    setEditingTitle(conversation.title);
                  }}
                >
                  ✎
                </button>
                <button type="button" title="归档" onClick={() => void archive(conversation.id)}>
                  📥
                </button>
                <button type="button" title="删除" onClick={() => void remove(conversation.id)}>
                  🗑
                </button>
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* 右：对话主区 */}
      <div className="assistant-view-main">
        <header className="assistant-view-header">
          <div className="assistant-view-title">
            <span className="slack-canvas-agent-avatar" aria-hidden="true">
              AI
            </span>
            <div>
              <strong>AI 助理</strong>
              <p>个人工作区 · 仅本人可见 · 内容由 AI 生成，请自行核实</p>
            </div>
          </div>
          <div className="assistant-view-controls">
            <label className="assistant-view-agent-picker">
              <span>对话对象</span>
              <select
                value={agentId}
                onChange={(event) => setAgentId(event.target.value)}
                disabled={agentsLoading}
              >
                {/* 默认「自动」：不指定 agent，由 AgentHub 按意图路由挑最合适的。 */}
                <option value="">
                  {agentsLoading ? '加载中…' : '自动（AgentHub 按意图选择）'}
                </option>
                {agents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name}
                  </option>
                ))}
              </select>
            </label>
            {canForward && (
              <label className="assistant-view-agent-picker" title="「引用到频道」的目标频道">
                <span>引用到</span>
                <select value={forwardChannelId} onChange={(event) => setForwardChannelId(event.target.value)}>
                  {channels?.map((channel) => (
                    <option key={channel.id} value={channel.id}>
                      {channel.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </header>

        <div className="assistant-view-scroll" ref={bodyRef}>
          <div className="slack-canvas-agent-chat-messages assistant-view-messages">
            {agentsError && (
              <p className="slack-canvas-agent-chat-result error" role="status">
                {agentsError}
              </p>
            )}
            {historyLoading && <p className="assistant-view-hint">加载历史…</p>}
            {!historyLoading && messages.length === 0 && !streaming && !agentsLoading && (
              <p className="assistant-view-hint">
                发一条消息开始对话。支持多轮续聊、逐字流式；接入 OntoCore 的助手可直接回答本体里的数据。
              </p>
            )}
            {messages.map((message, index) => (
              <p className={`slack-canvas-agent-chat-message ${message.role === 'user' ? 'user' : 'agent'}`} key={index}>
                <strong>{message.role === 'user' ? '我' : 'AI 助理'}</strong>
                {message.role === 'assistant' ? (
                  <>
                    <span
                      className="assistant-view-rich"
                      // eslint-disable-next-line react/no-danger -- 已消毒 HTML，与频道消息一致的渲染器
                      dangerouslySetInnerHTML={{ __html: formatChannelMessageRichTextBody(message.content) }}
                    />
                    {message.content && (canForward || canCrystallize) && (
                      <span className="assistant-view-msg-actions">
                        {canForward && (
                          <button
                            type="button"
                            className="assistant-view-forward"
                            onClick={() => void forwardMessage(message.content)}
                            title="把这条结论引用到所选频道（团队可见）"
                          >
                            ↗ 引用到频道
                          </button>
                        )}
                        {canCrystallize &&
                          (crystallizeConfirmIndex === index ? (
                            <span className="assistant-view-confirm">
                              保存为个人文档？
                              <button type="button" className="assistant-view-confirm-yes" onClick={() => void crystallize(message.content)}>
                                确定
                              </button>
                              <button type="button" onClick={() => setCrystallizeConfirmIndex(null)}>
                                取消
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="assistant-view-forward"
                              onClick={() => setCrystallizeConfirmIndex(index)}
                              title="保存为你个人频道下的文档（之后可自行发布到其它频道的文档目录）"
                            >
                              📄 沉淀为文档
                            </button>
                          ))}
                      </span>
                    )}
                  </>
                ) : (
                  <span style={{ whiteSpace: 'pre-wrap' }}>{message.content}</span>
                )}
              </p>
            ))}
            {forwardNote && (
              <p className="slack-canvas-agent-chat-result" role="status">
                {forwardNote}
              </p>
            )}
            {crystallizeNote && (
              <p className="slack-canvas-agent-chat-result" role="status">
                {crystallizeNote}
              </p>
            )}
            {streaming && (
              <p className="slack-canvas-agent-chat-message agent" aria-live="polite">
                <strong>AI 助理</strong>
                <span className="assistant-view-rich">
                  <span dangerouslySetInnerHTML={{ __html: formatChannelMessageRichTextBody(streaming) }} />
                  <span className="assistant-view-caret" aria-hidden="true">
                    ▋
                  </span>
                </span>
              </p>
            )}
            {error && (
              <p className="slack-canvas-agent-chat-result error" role="status">
                {error}
              </p>
            )}
          </div>
        </div>

        {currentChannelContext && (
          <div className="assistant-view-context-bar">
            <button
              type="button"
              className="assistant-view-context-chip"
              onClick={bringInChannelContext}
              title={`把频道「${currentChannelContext.channelName}」的最近讨论带进新会话再提问`}
            >
              ＋ 带入「{currentChannelContext.channelName}」最近讨论
            </button>
          </div>
        )}
        <div className="assistant-view-composer">
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
            placeholder={busy ? '生成中…' : '给助手发消息（Enter 发送 · Shift+Enter 换行）'}
            rows={1}
            disabled={busy}
            aria-label="给 AI 助理发消息"
          />
          {busy ? (
            <button type="button" className="assistant-view-stop" onClick={stop} title="停止生成（保留已生成内容）">
              停止
            </button>
          ) : (
            <button
              type="button"
              className="assistant-view-send"
              onClick={() => void send()}
              disabled={!input.trim()}
              title="发送"
            >
              发送
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
