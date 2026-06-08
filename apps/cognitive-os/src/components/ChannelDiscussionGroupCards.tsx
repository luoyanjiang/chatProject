import { Bot, MessageSquareText, Plus, UserPlus } from 'lucide-react';

import {
  channelCanvasRoleAgentKeys,
  channelCanvasRoleAgentProfiles,
  type ChannelCanvasRoleAgentKey,
} from './channelWorkArtifactModel';

export interface ChannelDiscussionGroup {
  id: string;
  label: string;
  count: number;
}

export function ChannelDiscussionGroupCards({
  activeGroup,
  activeGroupId,
  aiRoleKeys,
  groups,
  isAiPickerOpen,
  onAddAiRole,
  onGroupChange,
  onToggleAiPicker,
}: {
  activeGroup: ChannelDiscussionGroup | undefined;
  activeGroupId: string;
  aiRoleKeys: ChannelCanvasRoleAgentKey[];
  groups: ChannelDiscussionGroup[];
  isAiPickerOpen: boolean;
  onAddAiRole: (roleKey: ChannelCanvasRoleAgentKey) => void;
  onGroupChange: (groupId: string) => void;
  onToggleAiPicker: () => void;
}) {
  return (
    <>
      <section className="channel-card channel-discussion-groups-card" aria-label="本频道讨论群">
        <div className="channel-card-header compact">
          <MessageSquareText size={17} aria-hidden="true" />
          <h3>本频道讨论群</h3>
          <span>{groups.length}</span>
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
          <button className="discussion-group-chip add" type="button">
            <Plus size={14} aria-hidden="true" />
            <span>新建讨论群</span>
          </button>
        </div>
      </section>
      <section className="channel-card discussion-group-ai-card" aria-label="讨论群 AI 协作">
        <div className="channel-card-header compact">
          <Bot size={17} aria-hidden="true" />
          <h3>讨论群 AI 协作</h3>
          <span>{aiRoleKeys.length + 1}</span>
        </div>
        <div className="discussion-group-ai-current">
          <span>当前讨论群</span>
          <strong>{activeGroup?.label ?? '默认讨论群'}</strong>
        </div>
        <div className="discussion-group-ai-list" aria-label="讨论群内 AI">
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
        <div className="discussion-group-ai-actions">
          <button
            aria-expanded={isAiPickerOpen}
            className="secondary-action compact-action"
            onClick={onToggleAiPicker}
            type="button"
          >
            <UserPlus size={14} aria-hidden="true" />
            拉入角色 AI
          </button>
        </div>
        {isAiPickerOpen ? (
          <div className="discussion-group-ai-menu" role="menu" aria-label="讨论群可加入的 AI">
            {channelCanvasRoleAgentKeys.map((roleKey) => {
              const profile = channelCanvasRoleAgentProfiles[roleKey];
              const isJoined = aiRoleKeys.includes(roleKey);
              return (
                <button
                  aria-label={profile.label}
                  disabled={isJoined}
                  key={roleKey}
                  onClick={() => onAddAiRole(roleKey)}
                  role="menuitem"
                  type="button"
                >
                  <span>AI</span>
                  <strong>{profile.label}</strong>
                  <small>{isJoined ? '已在当前讨论群' : profile.focus}</small>
                </button>
              );
            })}
          </div>
        ) : null}
      </section>
    </>
  );
}
