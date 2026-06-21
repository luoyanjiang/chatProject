import { useState } from 'react';
import { Send, X } from 'lucide-react';
import type { AgentOutputEvaluationPayload } from './AgentOutputCard';
import { AgentOutputCard } from './AgentOutputCard';
import type { ChannelCanvasRoleAgentKey } from './channelWorkArtifactModel';

export type ChannelCanvasAgentLatestOutput = {
  content: string;
  contextUsed: string[];
  id: string;
  sourceRefs: string[];
  title: string;
};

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
  latestOutput?: ChannelCanvasAgentLatestOutput;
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
  onEvaluateAgentOutput = () => undefined,
  onGenerate,
  onRecommendAgent = () => undefined,
  onSuggestAgentImprovement = () => undefined,
}: {
  agentChat: ChannelCanvasAgentChatState;
  agentLabel: string;
  agentPrompt: string;
  onChangePrompt: (value: string) => void;
  onClose: () => void;
  onEvaluateAgentOutput?: (payload: AgentOutputEvaluationPayload) => void;
  onGenerate: () => void;
  onRecommendAgent?: (agentId: string) => void;
  onSuggestAgentImprovement?: (payload: { outputId: string; summary: string }) => void;
}) {
  const documentAgentId = `document-agent-${agentChat.roleKey}`;
  const [agentFeedbackStatus, setAgentFeedbackStatus] = useState('');
  const handleEvaluateAgentOutput = (payload: AgentOutputEvaluationPayload) => {
    onEvaluateAgentOutput(payload);
    setAgentFeedbackStatus('Agent 反馈已记录');
  };
  const handleRecommendAgent = (agentId: string) => {
    onRecommendAgent(agentId);
    setAgentFeedbackStatus('Agent 推荐已记录');
  };
  const handleSuggestAgentImprovement = (payload: { outputId: string; summary: string }) => {
    onSuggestAgentImprovement(payload);
    setAgentFeedbackStatus('Agent 改进建议已记录');
  };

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
        {agentChat.latestOutput ? (
          <AgentOutputCard
            actionSuggestions={[
              {
                description: '该输出已经写入当前频道文档，后续变更仍需要人工继续编辑或确认。',
                id: `${agentChat.latestOutput.id}-write-document`,
                label: '写入文档',
                riskLevel: 'L1',
                status: 'confirmed',
              },
            ]}
            agent={{
              id: documentAgentId,
              capabilities: [agentPrompt],
              dataAccessLevel: 'read_permitted',
              description: '基于当前频道文档上下文生成可审阅内容。',
              maintainerId: 'signalhub-document-agent',
              name: agentLabel,
              permissionScope: agentChat.latestOutput.sourceRefs,
              source: 'internal',
              status: 'active',
              supportedActions: ['write_document'],
              supportedContextTypes: ['channel_canvas', 'document_blocks', 'conversation_messages'],
              supportedOutputTypes: ['document_draft'],
              version: 'signalhub-local',
            }}
            confirmationState="confirmed"
            contextUsed={agentChat.latestOutput.contextUsed}
            output={{
              content: agentChat.latestOutput.content,
              id: agentChat.latestOutput.id,
              title: agentChat.latestOutput.title,
            }}
            sourceRefs={agentChat.latestOutput.sourceRefs}
            statusMessage={agentFeedbackStatus}
            onConfirmAction={() => undefined}
            onEvaluate={handleEvaluateAgentOutput}
            onRecommend={handleRecommendAgent}
            onSuggestImprovement={handleSuggestAgentImprovement}
          />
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
