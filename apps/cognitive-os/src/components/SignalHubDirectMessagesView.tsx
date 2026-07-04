import {
  Bot,
  CornerUpRight,
  MessageSquareText,
  Send,
  Users,
} from 'lucide-react';
import {
  useMemo,
  useState,
} from 'react';
import type {
  Channel,
  ChannelMember,
} from '../domain/types';
import {
  buildDirectMessageConversations,
  type DirectMessageEntry,
} from '../domain/directMessageConversations';

export interface SignalHubDirectMessagesViewProps {
  channels: Channel[];
  members: ChannelMember[];
  selectedChannelId: string;
  onForwardToChannel: (content: string) => void;
}

function formatDirectMessageTime(timestamp: string) {
  if (timestamp === '刚刚') {
    return timestamp;
  }

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return timestamp;
  }

  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function SignalHubDirectMessagesView({
  channels,
  members,
  selectedChannelId,
  onForwardToChannel,
}: SignalHubDirectMessagesViewProps) {
  const conversations = useMemo(
    () => buildDirectMessageConversations(members, selectedChannelId),
    [members, selectedChannelId],
  );
  const [selectedConversationId, setSelectedConversationId] = useState(conversations[0]?.id ?? '');
  const [draft, setDraft] = useState('');
  const [forwardStatus, setForwardStatus] = useState('');
  const [localMessagesByConversation, setLocalMessagesByConversation] = useState<Record<string, DirectMessageEntry[]>>(
    {},
  );
  const selectedConversation =
    conversations.find((conversation) => conversation.id === selectedConversationId) ?? conversations[0];
  const selectedChannel = channels.find((channel) => channel.id === selectedChannelId) ?? channels[0];
  const visibleMessages = selectedConversation
    ? [
        ...selectedConversation.seedMessages,
        ...(localMessagesByConversation[selectedConversation.id] ?? []),
      ]
    : [];
  const lastMessage = visibleMessages[visibleMessages.length - 1];

  const handleSend = () => {
    if (!selectedConversation) {
      return;
    }

    const content = draft.trim();

    if (!content) {
      return;
    }

    const message: DirectMessageEntry = {
      id: `dm-local-${selectedConversation.id}-${Date.now()}`,
      authorKind: 'human',
      authorName: '我',
      authorRole: '当前用户',
      content,
      createdAt: '刚刚',
    };

    setLocalMessagesByConversation((current) => ({
      ...current,
      [selectedConversation.id]: [...(current[selectedConversation.id] ?? []), message],
    }));
    setDraft('');
    setForwardStatus('');
  };

  const handleForward = () => {
    if (!selectedConversation || !lastMessage) {
      return;
    }

    onForwardToChannel(`来自私信「${selectedConversation.title}」：${lastMessage.content}`);
    setForwardStatus(`已转发到当前频道：${selectedConversation.title}`);
  };

  return (
    <section className="signalhub-dms" aria-label="SignalHub 私信">
      <div className="signalhub-dms-header">
        <div>
          <span className="module-kicker">
            <MessageSquareText size={16} aria-hidden="true" />
            Direct messages
          </span>
          <h2>私信</h2>
          <p>在点对点、小组和 AI 私聊中先澄清上下文，再把可复用结论转回频道形成组织记忆。</p>
        </div>
        <div className="signalhub-dms-current-channel" aria-label="当前频道">
          <span>回流频道</span>
          <strong>{selectedChannel?.name ?? '当前频道'}</strong>
        </div>
      </div>

      <div className="signalhub-dms-layout">
        <aside className="signalhub-dms-list" aria-label="私信会话列表">
          {conversations.map((conversation) => {
            const Icon = conversation.kind === 'group' ? Users : conversation.kind === 'ai' ? Bot : MessageSquareText;
            const localCount = localMessagesByConversation[conversation.id]?.length ?? 0;

            return (
              <button
                className={conversation.id === selectedConversation?.id ? 'active' : undefined}
                key={conversation.id}
                onClick={() => {
                  setSelectedConversationId(conversation.id);
                  setForwardStatus('');
                }}
                type="button"
              >
                <Icon size={17} aria-hidden="true" />
                <span>
                  <strong>{conversation.title}</strong>
                  <small>{conversation.description}</small>
                </span>
                {localCount > 0 && <em>{localCount}</em>}
              </button>
            );
          })}
        </aside>

        {selectedConversation && (
          <div className="signalhub-dms-thread">
            <div className="signalhub-dms-thread-header">
              <div>
                <h3>{selectedConversation.title}</h3>
                <p>{selectedConversation.description}</p>
              </div>
              <button
                className="secondary-action compact-action"
                disabled={!lastMessage}
                onClick={handleForward}
                type="button"
              >
                <CornerUpRight size={14} aria-hidden="true" />
                转发到当前频道
              </button>
            </div>

            <div className="signalhub-dms-participants" aria-label="私信参与人">
              {selectedConversation.participants.length > 0 ? (
                selectedConversation.participants.map((participant) => (
                  <span key={participant.id}>
                    {participant.kind === 'ai' ? 'AI' : '人'}
                    {' · '}
                    {participant.name}
                  </span>
                ))
              ) : (
                <span>通用 AI</span>
              )}
            </div>

            <div className="signalhub-dms-messages" aria-label={`${selectedConversation.title} 私信消息`}>
              {visibleMessages.map((message) => (
                <article className={message.authorKind === 'ai' ? 'ai' : undefined} key={message.id}>
                  <div>
                    <strong>{message.authorName}</strong>
                    <span>{message.authorRole}</span>
                    <time>{formatDirectMessageTime(message.createdAt)}</time>
                  </div>
                  <p>{message.content}</p>
                </article>
              ))}
            </div>

            <div className="signalhub-dms-forward-note">
              <strong>把私聊结论转发到当前频道</strong>
              <span>转发后会生成频道消息，后续可继续写入文档、List、机会或立项材料。</span>
            </div>

            <form
              className="signalhub-dms-composer"
              onSubmit={(event) => {
                event.preventDefault();
                handleSend();
              }}
            >
              <textarea
                aria-label="私信输入"
                onChange={(event) => setDraft(event.target.value)}
                placeholder={`给 ${selectedConversation.title} 发消息`}
                rows={2}
                value={draft}
              />
              <button className="primary-action compact-action" disabled={!draft.trim()} type="submit">
                <Send size={14} aria-hidden="true" />
                发送私信
              </button>
            </form>

            {forwardStatus && (
              <p className="signalhub-dms-status" aria-live="polite">
                {forwardStatus}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
