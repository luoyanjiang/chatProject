import { Send, X } from 'lucide-react';
import type { ChannelCanvasRoleAgentKey } from './channelWorkArtifactModel';

export type ChannelCanvasAgentChatMessage = {
  id: string;
  roleKey?: ChannelCanvasRoleAgentKey;
  role: 'agent' | 'user';
  speakerLabel?: string;
  text: string;
};

export type ChannelCanvasAgentChatState = {
  isAgentPickerOpen?: boolean;
  isUserPickerOpen?: boolean;
  message?: string;
  messages: ChannelCanvasAgentChatMessage[];
  participantMemberIds: string[];
  participantRoleKeys: ChannelCanvasRoleAgentKey[];
  prompt: string;
  roleKey: ChannelCanvasRoleAgentKey;
  status: 'error' | 'fallback' | 'generated' | 'generating' | 'idle';
};

export function ChannelCanvasAgentChatPanel({
  agentChat,
  agentLabel,
  agentPrompt,
  onChangePrompt,
  onClose,
  onGenerate,
}: {
  agentChat: ChannelCanvasAgentChatState;
  agentLabel: string;
  agentPrompt: string;
  onChangePrompt: (value: string) => void;
  onClose: () => void;
  onGenerate: () => void;
}) {
  return (
    <section aria-label={`${agentLabel} 对话`} className="slack-canvas-agent-chat" role="region">
      <div className="slack-canvas-agent-chat-header">
        <span className="slack-canvas-agent-avatar" aria-hidden="true">AI</span>
        <div>
          <strong>{agentLabel}</strong>
          <p>我可以先和你确认要补充什么，再把结果写入文档。</p>
        </div>
        <button aria-label={`关闭${agentLabel} 对话`} className="slack-list-icon-button" onClick={onClose} type="button">
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      <div className="slack-canvas-agent-chat-messages">
        <p>
          <strong>{agentLabel}</strong>
          <span>{agentPrompt}</span>
        </p>
        {agentChat.messages.map((message) => (
          <p className={`slack-canvas-agent-chat-message ${message.role}`} key={message.id}>
            <strong>{message.speakerLabel ?? (message.role === 'agent' ? agentLabel : '你')}</strong>
            <span>{message.text}</span>
          </p>
        ))}
        {agentChat.status !== 'idle' ? (
          <p className={`slack-canvas-agent-chat-result ${agentChat.status}`} role="status">
            {agentChat.message}
          </p>
        ) : null}
      </div>
      <div className="slack-canvas-agent-chat-composer">
        <textarea
          aria-label={`对${agentLabel} 说`}
          disabled={agentChat.status === 'generating'}
          onChange={(event) => onChangePrompt(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
              event.preventDefault();
              onGenerate();
            }
          }}
          placeholder="比如：帮我补充预算委员会复述材料和成功指标"
          rows={2}
          value={agentChat.prompt}
        />
        <button
          className="primary-action compact-action"
          disabled={agentChat.prompt.trim().length === 0 || agentChat.status === 'generating'}
          onClick={onGenerate}
          type="button"
        >
          {agentChat.status === 'generating' ? '生成中' : '生成文档内容'}
          <Send size={14} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
