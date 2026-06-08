import { useState, type FormEvent } from 'react';
import { Bot, UserPlus } from 'lucide-react';

import { Badge } from './commonUi';
import type { Channel, ChannelWorkspace } from '../domain/types';

export interface ChannelInviteRequest {
  memberName: string;
  role?: string;
}

export interface ChannelAiRoleRequest {
  aiMode?: Channel['aiMode'];
  aiName?: string;
  role?: string;
}

export function ChannelHeaderPanel({
  channelDisplayName,
  workspace,
  onAddAiRole,
  onInviteMember,
}: {
  channelDisplayName: string;
  workspace: ChannelWorkspace;
  onAddAiRole: (input: ChannelAiRoleRequest) => string | undefined | Promise<string | undefined>;
  onInviteMember: (input: ChannelInviteRequest) => string | undefined | Promise<string | undefined>;
}) {
  const [isInvitePanelOpen, setIsInvitePanelOpen] = useState(false);
  const [isAiRolePanelOpen, setIsAiRolePanelOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('协作成员');
  const [inviteError, setInviteError] = useState<string | undefined>();
  const [isInviteSubmitting, setIsInviteSubmitting] = useState(false);
  const [aiName, setAiName] = useState('');
  const [aiRole, setAiRole] = useState('研究员');
  const [aiMode, setAiMode] = useState<Channel['aiMode']>('协作');
  const [aiRoleError, setAiRoleError] = useState<string | undefined>();
  const [isAiRoleSubmitting, setIsAiRoleSubmitting] = useState(false);
  const channelAdminNames = workspace.admins.map((member) => member.name).join('、') || '频道管理员';
  const canInvite = inviteName.trim().length > 0;
  const canAddAiRole = aiRole.trim().length > 0;

  const handleInviteSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canInvite || isInviteSubmitting) {
      setInviteError('请输入成员姓名。');
      return;
    }

    setIsInviteSubmitting(true);
    try {
      const error = await onInviteMember({
        memberName: inviteName,
        role: inviteRole,
      });

      if (error) {
        setInviteError(error);
        return;
      }

      setInviteName('');
      setInviteRole('协作成员');
      setInviteError(undefined);
      setIsInvitePanelOpen(false);
    } finally {
      setIsInviteSubmitting(false);
    }
  };

  const handleAiRoleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canAddAiRole || isAiRoleSubmitting) {
      setAiRoleError('请输入 AI 角色定位。');
      return;
    }

    setIsAiRoleSubmitting(true);
    try {
      const error = await onAddAiRole({
        aiMode,
        aiName,
        role: aiRole,
      });

      if (error) {
        setAiRoleError(error);
        return;
      }

      setAiName('');
      setAiRole('研究员');
      setAiMode('协作');
      setAiRoleError(undefined);
      setIsAiRolePanelOpen(false);
    } finally {
      setIsAiRoleSubmitting(false);
    }
  };

  return (
    <div className="channel-header">
      <div>
        <div className="candidate-meta">
          <Badge tone="accent">{workspace.channel.type}</Badge>
          <Badge>{workspace.channel.aiMode}</Badge>
          <Badge>{workspace.channel.status}</Badge>
        </div>
        <h2>{channelDisplayName}</h2>
        <p>{workspace.channel.summary}</p>
      </div>
      <div className="channel-header-actions">
        <div className="avatar-stack" aria-label="频道参与人">
          {workspace.participants.slice(0, 5).map((member) => (
            <span className={member.kind === 'ai' ? 'avatar ai-avatar' : 'avatar'} key={member.id}>
              {member.name.slice(0, 1)}
            </span>
          ))}
        </div>
        <div className="channel-admin-actions">
          <button
            className="secondary-action"
            onClick={() => {
              setIsInvitePanelOpen((isOpen) => !isOpen);
              setIsAiRolePanelOpen(false);
              setInviteError(undefined);
            }}
            type="button"
          >
            邀请成员
            <UserPlus size={15} aria-hidden="true" />
          </button>
          <button
            className="ghost-action"
            onClick={() => {
              setIsAiRolePanelOpen((isOpen) => !isOpen);
              setIsInvitePanelOpen(false);
              setAiRoleError(undefined);
            }}
            type="button"
          >
            添加 AI 角色
            <Bot size={15} aria-hidden="true" />
          </button>
        </div>
        {isInvitePanelOpen && (
          <form className="invite-panel" onSubmit={handleInviteSubmit}>
            <p className="governance-inline-note">
              成员邀请由 {channelAdminNames} 确认；未授权请求会进入后台人工审批。
            </p>
            <div className="invite-grid">
              <label className="invite-field">
                <span>成员姓名</span>
                <input
                  aria-label="成员姓名"
                  onChange={(event) => {
                    setInviteName(event.target.value);
                    setInviteError(undefined);
                  }}
                  placeholder="例如：运营负责人"
                  value={inviteName}
                />
              </label>
              <label className="invite-field">
                <span>协作角色</span>
                <input
                  aria-label="协作角色"
                  onChange={(event) => setInviteRole(event.target.value)}
                  placeholder="例如：运营协同"
                  value={inviteRole}
                />
              </label>
            </div>
            {inviteError && <p className="invite-error">{inviteError}</p>}
            <div className="package-actions">
              <button className="primary-action" disabled={!canInvite || isInviteSubmitting} type="submit">
                {isInviteSubmitting ? '发送中' : '发送邀请'}
                <UserPlus size={15} aria-hidden="true" />
              </button>
              <button
                className="ghost-action"
                onClick={() => {
                  setIsInvitePanelOpen(false);
                  setInviteError(undefined);
                }}
                type="button"
              >
                取消
              </button>
            </div>
          </form>
        )}
        {isAiRolePanelOpen && (
          <form className="invite-panel ai-role-panel" onSubmit={handleAiRoleSubmit}>
            <p className="governance-inline-note">
              AI 角色加入后按频道权限参与讨论；高风险动作仍需 {channelAdminNames} 审批。
            </p>
            <div className="invite-grid">
              <label className="invite-field">
                <span>AI 名称</span>
                <input
                  aria-label="AI 名称"
                  onChange={(event) => {
                    setAiName(event.target.value);
                    setAiRoleError(undefined);
                  }}
                  placeholder="默认：AI 研究员"
                  value={aiName}
                />
              </label>
              <label className="invite-field">
                <span>角色定位</span>
                <input
                  aria-label="AI 角色定位"
                  onChange={(event) => {
                    setAiRole(event.target.value);
                    setAiRoleError(undefined);
                  }}
                  placeholder="例如：增长分析"
                  value={aiRole}
                />
              </label>
              <label className="invite-field">
                <span>参与模式</span>
                <select
                  aria-label="AI 参与模式"
                  onChange={(event) => setAiMode(event.target.value as Channel['aiMode'])}
                  value={aiMode}
                >
                  <option value="观察">观察</option>
                  <option value="响应">响应</option>
                  <option value="协作">协作</option>
                  <option value="主持">主持</option>
                </select>
              </label>
            </div>
            {aiRoleError && <p className="invite-error">{aiRoleError}</p>}
            <div className="package-actions">
              <button className="primary-action" disabled={!canAddAiRole || isAiRoleSubmitting} type="submit">
                {isAiRoleSubmitting ? '添加中' : '确认添加'}
                <Bot size={15} aria-hidden="true" />
              </button>
              <button
                className="ghost-action"
                onClick={() => {
                  setIsAiRolePanelOpen(false);
                  setAiRoleError(undefined);
                }}
                type="button"
              >
                取消
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
