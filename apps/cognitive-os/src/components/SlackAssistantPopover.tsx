import { Bot, FileText, Inbox, MessageSquarePlus, Sparkles, X, type LucideIcon } from 'lucide-react';
import { useState } from 'react';

type SlackAssistantSuggestion = {
  description: string;
  icon: LucideIcon;
  id: 'summary' | 'inbox' | 'follow-up';
  label: string;
};

const slackAssistantSuggestions: SlackAssistantSuggestion[] = [
  {
    description: '把频道讨论、外部信号和推荐动作合成今日可复核摘要。',
    icon: FileText,
    id: 'summary',
    label: '总结当前频道',
  },
  {
    description: '跳到提及、线程、批注、List 分配和 Agent 请求的待处理队列。',
    icon: Inbox,
    id: 'inbox',
    label: '查找待处理事项',
  },
  {
    description: '基于当前频道上下文准备一条后续跟进提示，交给 AI 事件继续处理。',
    icon: MessageSquarePlus,
    id: 'follow-up',
    label: '撰写跟进消息',
  },
];

export function SlackAssistantPopover({
  selectedChannelLabel,
  onClose,
  onOpenAiEvents,
  onOpenInbox,
  onSummarizeChannel,
}: {
  selectedChannelLabel: string;
  onClose: () => void;
  onOpenAiEvents: () => void;
  onOpenInbox: () => void;
  onSummarizeChannel: () => void;
}) {
  const [status, setStatus] = useState('Slackbot AI 已连接当前频道上下文。');
  const handleSuggestion = (suggestion: SlackAssistantSuggestion) => {
    if (suggestion.id === 'summary') {
      onSummarizeChannel();
      return;
    }

    if (suggestion.id === 'inbox') {
      onOpenInbox();
      return;
    }

    setStatus('跟进提示已准备，可在 AI 事件中继续处理。');
  };

  return (
    <section className="slack-assistant-popover" aria-label="Slackbot AI 助手">
      <div className="slack-assistant-heading">
        <span className="slack-assistant-avatar">
          <Bot size={16} aria-hidden="true" />
        </span>
        <div>
          <strong>Slackbot AI</strong>
          <small>{selectedChannelLabel}</small>
        </div>
        <button aria-label="关闭 AI 助手" onClick={onClose} type="button">
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="slack-assistant-status" role="status">
        <Sparkles size={14} aria-hidden="true" />
        <span>{status}</span>
      </div>

      <div className="slack-assistant-suggestions">
        {slackAssistantSuggestions.map((suggestion) => {
          const Icon = suggestion.icon;

          return (
            <button
              aria-label={suggestion.label}
              key={suggestion.id}
              onClick={() => handleSuggestion(suggestion)}
              type="button"
            >
              <span>
                <Icon size={16} aria-hidden="true" />
              </span>
              <strong>{suggestion.label}</strong>
              <small>{suggestion.description}</small>
            </button>
          );
        })}
      </div>

      <div className="slack-assistant-footer">
        <button onClick={onOpenAiEvents} type="button">
          在 AI 事件中继续
        </button>
      </div>
    </section>
  );
}
