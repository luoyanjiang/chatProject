import { useMemo, useState, type FormEvent } from 'react';
import { Bot, MessageSquareText, Plus, Search, Send, UserPlus, X } from 'lucide-react';

import {
  channelCanvasRoleAgentKeys,
  channelCanvasRoleAgentProfiles,
  type ChannelCanvasRoleAgentKey,
} from './channelWorkArtifactModel';

export interface ChannelDiscussionGroup {
  id: string;
  label: string;
  count: number;
  focus?: string;
}

export interface ChannelDiscussionGroupMessage {
  authorLabel: string;
  authorType: 'ai' | 'human';
  createdAt: string;
  id: string;
  text: string;
}

export function ChannelDiscussionGroupCards({
  activeGroup,
  activeGroupFocus,
  activeGroupId,
  aiRoleKeys,
  draft,
  groups,
  messages,
  onAddAiRole,
  onChangeDraft,
  onCreateGroup,
  onGroupChange,
  onSubmitMessage,
}: {
  activeGroup: ChannelDiscussionGroup | undefined;
  activeGroupFocus?: string;
  activeGroupId: string;
  aiRoleKeys: ChannelCanvasRoleAgentKey[];
  draft: string;
  groups: ChannelDiscussionGroup[];
  messages: ChannelDiscussionGroupMessage[];
  onAddAiRole: (roleKey: ChannelCanvasRoleAgentKey) => void;
  onChangeDraft: (value: string) => void;
  onCreateGroup: (payload: { focus: string; label: string }) => void;
  onGroupChange: (groupId: string) => void;
  onSubmitMessage: () => void;
}) {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [groupLabelDraft, setGroupLabelDraft] = useState('');
  const [groupFocusDraft, setGroupFocusDraft] = useState('');
  const [groupCreateError, setGroupCreateError] = useState('');
  const [aiSearchQuery, setAiSearchQuery] = useState('');
  const [selectedAiRoleKey, setSelectedAiRoleKey] = useState<ChannelCanvasRoleAgentKey | undefined>();
  const availableAiRoles = useMemo(
    () =>
      channelCanvasRoleAgentKeys
        .filter((roleKey) => !aiRoleKeys.includes(roleKey))
        .filter((roleKey) => {
          const profile = channelCanvasRoleAgentProfiles[roleKey];
          const normalizedQuery = aiSearchQuery.trim().toLowerCase();

          if (!normalizedQuery) {
            return true;
          }

          return `${profile.label} ${profile.focus}`.toLowerCase().includes(normalizedQuery);
        }),
    [aiRoleKeys, aiSearchQuery],
  );

  const handleCreateGroupSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const label = groupLabelDraft.trim();
    const focus = groupFocusDraft.trim();

    if (!label) {
      setGroupCreateError('请输入讨论群名称。');
      return;
    }

    onCreateGroup({
      focus: focus || `围绕 ${label} 聚合消息、证据和后续动作。`,
      label,
    });
    setGroupLabelDraft('');
    setGroupFocusDraft('');
    setGroupCreateError('');
    setIsCreateModalOpen(false);
  };

  const handleInviteAiSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedAiRoleKey) {
      return;
    }

    onAddAiRole(selectedAiRoleKey);
    setSelectedAiRoleKey(undefined);
    setAiSearchQuery('');
    setIsInviteModalOpen(false);
  };

  return (
    <>
      <section className="channel-card channel-discussion-groups-card" aria-label="本频道讨论群">
        <div className="channel-card-header compact">
          <MessageSquareText size={17} aria-hidden="true" />
          <h3>本频道讨论群</h3>
          <span>{groups.length}</span>
          <button
            aria-label="新建讨论群"
            className="discussion-group-inline-action"
            onClick={() => setIsCreateModalOpen(true)}
            title="新建讨论群"
            type="button"
          >
            <Plus size={13} aria-hidden="true" />
            <span className="sr-only">新建讨论群</span>
          </button>
        </div>
        <div className="discussion-group-list">
          {groups.map((group) => (
            <button
              aria-label={group.label}
              className={activeGroupId === group.id ? 'discussion-group-chip active' : 'discussion-group-chip'}
              key={group.id}
              onClick={() => onGroupChange(group.id)}
              type="button"
            >
              <MessageSquareText size={14} aria-hidden="true" />
              <span>{group.label}</span>
              <strong>{group.count}</strong>
            </button>
          ))}
        </div>
      </section>
      <section className="channel-card discussion-group-ai-card" aria-label="讨论群 AI 协作">
        <div className="channel-card-header compact">
          <Bot size={17} aria-hidden="true" />
          <h3>讨论群 AI 协作</h3>
          <span>{aiRoleKeys.length + 1}</span>
          <button
            aria-label="拉入角色 AI"
            className="discussion-group-inline-action"
            onClick={() => setIsInviteModalOpen(true)}
            title="拉入角色 AI"
            type="button"
          >
            <UserPlus size={13} aria-hidden="true" />
            <span className="sr-only">拉入角色 AI</span>
          </button>
        </div>
        <div className="discussion-group-ai-summary">
          <div className="discussion-group-ai-current">
            <span>当前讨论群</span>
            <strong>{activeGroup?.label ?? '默认讨论群'}</strong>
          </div>
          <div className="discussion-group-ai-list" aria-label="讨论群内 AI">
            <span className="discussion-group-ai-inline-label">已加入 AI</span>
            <span className="discussion-group-ai-chip default-ai">
              <Bot size={13} aria-hidden="true" />
              通用 AI
            </span>
            {aiRoleKeys.map((roleKey) => {
              const profile = channelCanvasRoleAgentProfiles[roleKey];
              return (
                <span className="discussion-group-ai-chip" key={roleKey}>
                  <Bot size={13} aria-hidden="true" />
                  {profile.label}
                </span>
              );
            })}
          </div>
        </div>
      </section>
      <section className="channel-card discussion-group-conversation-card" aria-label="讨论群消息">
        <div className="channel-card-header compact">
          <MessageSquareText size={17} aria-hidden="true" />
          <h3>{activeGroup?.label ?? '默认讨论群'}</h3>
        </div>
        {activeGroupFocus ? (
          <p className="discussion-group-focus-note">{activeGroupFocus}</p>
        ) : null}
        <div className="discussion-group-message-list">
          {messages.length > 0 ? (
            messages.map((message) => (
              <article
                className={`discussion-group-message ${message.authorType === 'ai' ? 'ai' : 'human'}`}
                key={message.id}
              >
                <div className="discussion-group-message-meta">
                  <strong>{message.authorLabel}</strong>
                  <span>{new Date(message.createdAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <p>{message.text}</p>
              </article>
            ))
          ) : (
            <p className="empty-note">当前讨论群还没有消息，先发一条把主题拉起来。</p>
          )}
        </div>
        <div className="discussion-group-composer">
          <textarea
            aria-label="在讨论群中发消息"
            onChange={(event) => onChangeDraft(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                event.preventDefault();
                onSubmitMessage();
              }
            }}
            placeholder="围绕当前讨论群发送消息，或 @AI 请求补充证据"
            rows={3}
            value={draft}
          />
          <button
            className="primary-action compact-action"
            disabled={draft.trim().length === 0}
            onClick={onSubmitMessage}
            type="button"
          >
            发送消息
            <Send size={14} aria-hidden="true" />
          </button>
        </div>
      </section>
      {isCreateModalOpen ? (
        <div className="channel-side-panel-modal-backdrop" role="presentation">
          <form
            aria-label="新建讨论群"
            aria-modal="true"
            className="channel-side-panel-modal"
            onSubmit={handleCreateGroupSubmit}
            role="dialog"
          >
            <div className="channel-side-panel-modal-header">
              <div>
                <span>讨论群设置</span>
                <h2>新建讨论群</h2>
              </div>
              <button
                aria-label="关闭 新建讨论群"
                className="channel-side-panel-modal-close"
                onClick={() => {
                  setIsCreateModalOpen(false);
                  setGroupLabelDraft('');
                  setGroupFocusDraft('');
                  setGroupCreateError('');
                }}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            <p className="governance-inline-note">讨论群只在当前频道内沉淀主题线索，不新建独立数据层。</p>
            <label className="invite-field">
              <span>讨论群名称</span>
              <input
                aria-label="讨论群名称"
                onChange={(event) => {
                  setGroupLabelDraft(event.target.value);
                  setGroupCreateError('');
                }}
                placeholder="例如：审批异议澄清"
                value={groupLabelDraft}
              />
            </label>
            <label className="invite-field">
              <span>关注主题</span>
              <input
                aria-label="关注主题"
                onChange={(event) => setGroupFocusDraft(event.target.value)}
                placeholder="例如：围绕预算审批链条组织证据和后续动作"
                value={groupFocusDraft}
              />
            </label>
            {groupCreateError ? <p className="invite-error">{groupCreateError}</p> : null}
            <div className="package-actions">
              <button className="primary-action" disabled={!groupLabelDraft.trim()} type="submit">
                创建讨论群
              </button>
              <button
                className="ghost-action"
                onClick={() => {
                  setIsCreateModalOpen(false);
                  setGroupLabelDraft('');
                  setGroupFocusDraft('');
                  setGroupCreateError('');
                }}
                type="button"
              >
                取消
              </button>
            </div>
          </form>
        </div>
      ) : null}
      {isInviteModalOpen ? (
        <div className="channel-side-panel-modal-backdrop" role="presentation">
          <form
            aria-label="拉入角色 AI"
            aria-modal="true"
            className="channel-side-panel-modal"
            onSubmit={handleInviteAiSubmit}
            role="dialog"
          >
            <div className="channel-side-panel-modal-header">
              <div>
                <span>讨论群 AI 协作</span>
                <h2>拉入角色 AI</h2>
              </div>
              <button
                aria-label="关闭 拉入角色 AI"
                className="channel-side-panel-modal-close"
                onClick={() => {
                  setIsInviteModalOpen(false);
                  setSelectedAiRoleKey(undefined);
                  setAiSearchQuery('');
                }}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            <p className="governance-inline-note">先搜索，再选择要加入当前讨论群的角色 AI；加入后仍继承频道权限。</p>
            <label className="member-search-field discussion-group-search-field">
              <Search size={13} aria-hidden="true" />
              <input
                aria-label="搜索可加入的 AI"
                onChange={(event) => setAiSearchQuery(event.target.value)}
                placeholder="搜索 AI 名称或擅长领域"
                type="search"
                value={aiSearchQuery}
              />
            </label>
            <div className="discussion-group-ai-option-list" role="list" aria-label="可加入的角色 AI">
              {availableAiRoles.length === 0 ? (
                <p className="empty-note">没有可加入的角色 AI。</p>
              ) : (
                availableAiRoles.map((roleKey) => {
                  const profile = channelCanvasRoleAgentProfiles[roleKey];
                  const isSelected = selectedAiRoleKey === roleKey;

                  return (
                    <button
                      aria-pressed={isSelected}
                      className={isSelected ? 'discussion-group-ai-option active' : 'discussion-group-ai-option'}
                      key={roleKey}
                      onClick={() => setSelectedAiRoleKey(roleKey)}
                      type="button"
                    >
                      <span>AI</span>
                      <div>
                        <strong>{profile.label}</strong>
                        <small>{profile.focus}</small>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
            <div className="package-actions">
              <button className="primary-action" disabled={!selectedAiRoleKey} type="submit">
                加入当前讨论群
              </button>
              <button
                className="ghost-action"
                onClick={() => {
                  setIsInviteModalOpen(false);
                  setSelectedAiRoleKey(undefined);
                  setAiSearchQuery('');
                }}
                type="button"
              >
                取消
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
