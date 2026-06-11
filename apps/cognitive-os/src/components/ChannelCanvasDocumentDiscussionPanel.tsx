import { Bot, Send, UserPlus } from 'lucide-react';
import type { ChannelMember, ManagedAgentDefinition } from '../domain/types';
import {
  channelCanvasRoleAgentProfiles,
  type ChannelCanvasRoleAgentKey,
} from './channelWorkArtifactModel';
import type { ChannelCanvasDocumentDiscussionMessage } from './channelCanvasDiscussionModel';

export function ChannelCanvasDocumentDiscussionPanel({
  activeCanvasTitle,
  availableAgentKeys,
  availableManagedAgents,
  availableMembers,
  draft,
  isAgentPickerOpen,
  isMemberPickerOpen,
  managedAgents,
  members,
  messages,
  roleKeys,
  onAddAgent,
  onAddManagedAgent,
  onAddMember,
  onAppendAgentMessage,
  onChangeDraft,
  onRequestAction,
  onSubmitMessage,
  onToggleAgentPicker,
  onToggleMemberPicker,
}: {
  activeCanvasTitle: string;
  availableAgentKeys: ChannelCanvasRoleAgentKey[];
  availableManagedAgents: ManagedAgentDefinition[];
  availableMembers: ChannelMember[];
  draft: string;
  isAgentPickerOpen: boolean;
  isMemberPickerOpen: boolean;
  managedAgents: ManagedAgentDefinition[];
  members: ChannelMember[];
  messages: ChannelCanvasDocumentDiscussionMessage[];
  roleKeys: ChannelCanvasRoleAgentKey[];
  onAddAgent: (roleKey: ChannelCanvasRoleAgentKey) => void;
  onAddManagedAgent: (agentId: string) => void;
  onAddMember: (memberId: string) => void;
  onAppendAgentMessage: (messageId: string) => void;
  onChangeDraft: (value: string) => void;
  onRequestAction: (messageId: string, actionId: string) => void;
  onSubmitMessage: () => void;
  onToggleAgentPicker: () => void;
  onToggleMemberPicker: () => void;
}) {
  const hasAvailableAgents = availableAgentKeys.length > 0 || availableManagedAgents.length > 0;

  return (
    <aside aria-label={`${activeCanvasTitle} 文档讨论区`} className="slack-canvas-document-discussion" role="region">
      <div className="slack-canvas-document-discussion-header">
        <span className="slack-canvas-agent-avatar" aria-hidden="true">AI</span>
        <div>
          <strong>文档讨论区</strong>
          <p>围绕当前文档讨论、分工和协作。</p>
        </div>
      </div>

      <div className="slack-canvas-document-discussion-context">
        <span>当前文档</span>
        <strong>{activeCanvasTitle}</strong>
      </div>

      <div className="slack-canvas-document-discussion-participants" aria-label="文档讨论参与者">
        <span className="slack-canvas-agent-participant user">你</span>
        <span className="slack-canvas-agent-participant ai">
          <Bot size={13} aria-hidden="true" />
          通用 AI
        </span>
        {members.map((member) => (
          <span className="slack-canvas-agent-participant user" key={member.id}>
            {member.name}
          </span>
        ))}
        {roleKeys.map((roleKey) => {
          const profile = channelCanvasRoleAgentProfiles[roleKey];
          return (
            <span className="slack-canvas-agent-participant ai" key={roleKey}>
              <Bot size={13} aria-hidden="true" />
              {profile.label}
            </span>
          );
        })}
        {managedAgents.map((agent) => (
          <span className="slack-canvas-agent-participant ai" key={agent.id}>
            <Bot size={13} aria-hidden="true" />
            {agent.name}
          </span>
        ))}
      </div>

      <div className="slack-canvas-document-discussion-action-anchor">
        <div className="slack-canvas-document-discussion-actions">
          <button
            aria-expanded={isMemberPickerOpen}
            className="secondary-action compact-action"
            onClick={onToggleMemberPicker}
            type="button"
          >
            <UserPlus size={14} aria-hidden="true" />
            拉入成员
          </button>
          <button
            aria-expanded={isAgentPickerOpen}
            className="secondary-action compact-action"
            onClick={onToggleAgentPicker}
            type="button"
          >
            <Bot size={14} aria-hidden="true" />
            拉入 AI Agent
          </button>
        </div>

        {(isMemberPickerOpen || isAgentPickerOpen) && (
          <div className="slack-canvas-document-discussion-popover-layer">
            {isMemberPickerOpen ? (
              <div
                className="slack-canvas-agent-inline-menu document-discussion-menu"
                role="menu"
                aria-label="可加入文档讨论的成员"
              >
                {availableMembers.length > 0 ? (
                  availableMembers.slice(0, 8).map((member) => (
                    <button
                      aria-label={member.name}
                      key={member.id}
                      onClick={() => onAddMember(member.id)}
                      role="menuitem"
                      type="button"
                    >
                      <span>{member.name.slice(0, 1)}</span>
                      <strong>{member.name}</strong>
                      <small>{member.role}</small>
                    </button>
                  ))
                ) : (
                  <p className="empty-note">可加入的成员都已在讨论区。</p>
                )}
              </div>
            ) : null}

            {isAgentPickerOpen ? (
              <div
                className="slack-canvas-agent-inline-menu document-discussion-menu"
                role="menu"
                aria-label="可加入文档讨论的 AI"
              >
                {hasAvailableAgents ? (
                  <>
                    {availableAgentKeys.map((roleKey) => {
                      const profile = channelCanvasRoleAgentProfiles[roleKey];
                      return (
                        <button
                          aria-label={profile.label}
                          key={roleKey}
                          onClick={() => onAddAgent(roleKey)}
                          role="menuitem"
                          type="button"
                        >
                          <span>AI</span>
                          <strong>{profile.label}</strong>
                          <small>{profile.focus}</small>
                        </button>
                      );
                    })}
                    {availableManagedAgents.map((agent) => (
                      <button
                        aria-label={agent.name}
                        key={agent.id}
                        onClick={() => onAddManagedAgent(agent.id)}
                        role="menuitem"
                        type="button"
                      >
                        <span>{agent.source === 'external' ? 'EXT' : 'AI'}</span>
                        <strong>{agent.name}</strong>
                        <small>
                          {agent.source === 'external' ? agent.endpoint ?? agent.scope : `${agent.templateName} · ${agent.scope}`}
                        </small>
                      </button>
                    ))}
                  </>
                ) : (
                  <p className="empty-note">可加入的 AI 都已在讨论区。</p>
                )}
              </div>
            ) : null}
          </div>
        )}
      </div>

      <div className="slack-canvas-document-discussion-messages" aria-label="文档讨论消息">
        <p className="slack-canvas-agent-chat-message agent">
          <strong>通用 AI</strong>
          <span>我会结合当前文档上下文协助梳理问题、分派角色和沉淀后续动作。</span>
        </p>
        {messages.map((message) => (
          <p className={`slack-canvas-agent-chat-message ${message.authorType}`} key={message.id}>
            <strong>{message.authorLabel}</strong>
            <span>{message.text}</span>
            {message.bodyToAppend ? (
              message.isAppendedToDocument ? (
                <small className="slack-canvas-discussion-action-status">已写入文档</small>
              ) : (
                <button
                  className="secondary-action compact-action slack-canvas-discussion-write-action"
                  onClick={() => onAppendAgentMessage(message.id)}
                  type="button"
                >
                  写入文档：{message.authorLabel}
                </button>
              )
            ) : null}
            {message.actionProposals?.length ? (
              <span className="slack-canvas-discussion-action-cards" role="group" aria-label={`动作提案：${message.authorLabel}`}>
                {message.actionProposals.map((action) =>
                  action.status === 'confirmed' || action.status === 'done' ? (
                    <small className="slack-canvas-discussion-action-status" key={action.id}>
                      {action.resultLabel ?? `已确认：${action.label}`}
                    </small>
                  ) : (
                    <button
                      className="secondary-action compact-action slack-canvas-discussion-proposal-action"
                      key={action.id}
                      onClick={() => onRequestAction(message.id, action.id)}
                      type="button"
                    >
                      确认动作：{action.label}
                    </button>
                  ),
                )}
              </span>
            ) : null}
          </p>
        ))}
      </div>

      <div className="slack-canvas-document-discussion-composer">
        <textarea
          aria-label="在文档讨论区发言"
          onChange={(event) => onChangeDraft(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
              event.preventDefault();
              onSubmitMessage();
            }
          }}
          placeholder="讨论问题、安排分工，或 @成员 / AI 跟进"
          rows={3}
          value={draft}
        />
        <button
          className="primary-action compact-action"
          disabled={draft.trim().length === 0}
          onClick={onSubmitMessage}
          type="button"
        >
          发送讨论消息
          <Send size={14} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
