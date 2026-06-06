import { useState } from 'react';
import { Send } from 'lucide-react';

export function IdeaDiscussionComposer({ onSendMessage }: { onSendMessage: (content: string) => void }) {
  const [draftMessage, setDraftMessage] = useState('');
  const canSend = draftMessage.trim().length > 0;

  const handleSubmit = () => {
    if (!canSend) {
      return;
    }

    onSendMessage(draftMessage);
    setDraftMessage('');
  };

  return (
    <form
      className="composer idea-discussion-composer"
      onSubmit={(event) => {
        event.preventDefault();
        handleSubmit();
      }}
    >
      <textarea
        aria-label="Idea 讨论输入"
        className="composer-input"
        onChange={(event) => setDraftMessage(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            handleSubmit();
          }
        }}
        placeholder="补充判断、证据、反例或 @AI 请求调研"
        rows={2}
        value={draftMessage}
      />
      <div className="composer-tools">
        <span>消息会写入来源频道，并带上当前 Idea 引用</span>
        <button className="primary-action" disabled={!canSend} type="submit">
          发送 Idea 讨论
          <Send size={15} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
