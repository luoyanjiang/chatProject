import { useEffect, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronRight,
  Copy,
  MessageCircle,
  MoreHorizontal,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';

import { Badge } from './commonUi';
import { MemberGovernanceProfileCard } from './MemberGovernanceProfileCard';
import { useRealtimePresenceMap } from '../app/useRealtimePresence';
import {
  buildChannelAiRoleEditorModel,
  buildChannelMemberGovernanceProfile,
  buildChannelMemberRoleEditorModel,
  filterChannelMembersForPanel,
  summarizeChannelMemberRoster,
  type ChannelInvitationDecision,
  type ChannelMemberPanelFilter,
} from '../domain/channelParticipants';
import type { Channel, ChannelGovernancePolicy, ChannelMember } from '../domain/types';

function formatChannelMemberMeta(member: ChannelMember) {
  const parts = [];
  if (member.isAdmin) {
    parts.push('管理员');
  }
  parts.push(member.role);

  if (member.invitationStatus === 'pending') {
    parts.push('待确认');
  }
  if (member.invitationStatus === 'accepted') {
    parts.push('已加入');
  }
  if (member.invitationStatus === 'rejected') {
    parts.push('已拒绝');
  }
  if (member.invitationStatus === 'expired') {
    parts.push('已撤回');
  }

  return parts.join(' · ');
}

function canShowActiveMemberControls(member: ChannelMember) {
  return (
    !member.isAdmin &&
    member.invitationStatus !== 'pending' &&
    member.invitationStatus !== 'rejected' &&
    member.invitationStatus !== 'expired'
  );
}

const uniqueExternalOrgRefs = (members: ChannelMember[]) =>
  Array.from(new Set(members.map((member) => member.externalOrgRef).filter((value): value is string => Boolean(value))));

function formatSlackMemberPresence(member: ChannelMember) {
  if (member.kind === 'ai') {
    return member.presence === 'online' ? 'AI 角色在线，可参与频道协作' : 'AI 角色离线，保留上下文';
  }

  return member.presence === 'online' ? '在线，可接收私信和 Huddle 邀请' : '离线，可稍后提醒';
}

export function ChannelParticipantsCard({
  channelAiMode,
  governancePolicy,
  participants,
  onDecideInvitation,
  onRemoveMember,
  onUpdateMemberRole,
}: {
  channelAiMode: Channel['aiMode'];
  governancePolicy: ChannelGovernancePolicy;
  participants: ChannelMember[];
  onDecideInvitation: (
    memberId: string,
    decision: ChannelInvitationDecision,
  ) => string | undefined | Promise<string | undefined>;
  onRemoveMember: (memberId: string) => string | undefined | Promise<string | undefined>;
  onUpdateMemberRole: (
    memberId: string,
    role: string,
    aiMode?: Channel['aiMode'],
  ) => string | undefined | Promise<string | undefined>;
}) {
  const [memberFilter, setMemberFilter] = useState<ChannelMemberPanelFilter>('all');
  const [memberSearchQuery, setMemberSearchQuery] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState<string | undefined>();
  const [isExternalGovernanceExpanded, setIsExternalGovernanceExpanded] = useState(false);
  const [expandedGovernanceMemberId, setExpandedGovernanceMemberId] = useState<string | undefined>();
  const [aiRoleDraft, setAiRoleDraft] = useState('');
  const [aiModeDraft, setAiModeDraft] = useState<Channel['aiMode']>('协作');
  const [aiRoleEditorMemberId, setAiRoleEditorMemberId] = useState<string | undefined>();
  const [roleDraft, setRoleDraft] = useState('');
  const [roleEditorMemberId, setRoleEditorMemberId] = useState<string | undefined>();
  const [slackProfileMemberId, setSlackProfileMemberId] = useState<string | undefined>();
  const [slackProfileStatus, setSlackProfileStatus] = useState('');
  const [memberActionMenuMemberId, setMemberActionMenuMemberId] = useState<string | undefined>();
  const [memberActionError, setMemberActionError] = useState<{ memberId: string; message: string } | undefined>();
  const [memberActionTargetId, setMemberActionTargetId] = useState<string | undefined>();
  // Phase 3b：实时在线态（backend 模式）。有值则覆盖静态 member.presence。
  const presenceMap = useRealtimePresenceMap();
  const memberRosterSummary = summarizeChannelMemberRoster(participants);
  const visibleParticipants = filterChannelMembersForPanel(participants, memberFilter, memberSearchQuery);
  const externalOrgRefs = uniqueExternalOrgRefs(participants);
  const pendingExternalGuestCount = participants.filter(
    (member) => member.externalOrgRef && member.invitationStatus === 'pending',
  ).length;

  useEffect(() => {
    if (!memberActionMenuMemberId || typeof document === 'undefined') {
      return undefined;
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('.member-action-menu-shell')) {
        return;
      }

      setMemberActionMenuMemberId(undefined);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [memberActionMenuMemberId]);

  const handleMemberAction = async (
    memberId: string,
    action: () => string | undefined | Promise<string | undefined>,
  ) => {
    if (memberActionTargetId) {
      return '已有成员操作正在处理中。';
    }

    setMemberActionTargetId(memberId);
    setMemberActionError(undefined);
    try {
      const error = await action();
      if (error) {
        setMemberActionError({ memberId, message: error });
        return error;
      }

      return undefined;
    } catch (error) {
      const message = error instanceof Error ? error.message : '成员操作失败。';
      setMemberActionError({
        memberId,
        message,
      });
      return message;
    } finally {
      setMemberActionTargetId(undefined);
    }
  };

  const openRoleEditor = (member: ChannelMember) => {
    setSelectedMemberId(member.id);
    setRoleEditorMemberId((current) => (current === member.id ? undefined : member.id));
    setAiRoleEditorMemberId(undefined);
    setSlackProfileMemberId(undefined);
    setMemberActionMenuMemberId(undefined);
    setRoleDraft(member.role);
    setMemberActionError(undefined);
  };

  const openAiRoleEditor = (member: ChannelMember) => {
    setSelectedMemberId(member.id);
    setAiRoleEditorMemberId((current) => (current === member.id ? undefined : member.id));
    setRoleEditorMemberId(undefined);
    setSlackProfileMemberId(undefined);
    setMemberActionMenuMemberId(undefined);
    setAiRoleDraft(member.role);
    setAiModeDraft(member.aiMode ?? channelAiMode);
    setMemberActionError(undefined);
  };

  const openSlackProfile = (member: ChannelMember) => {
    setSelectedMemberId(member.id);
    setSlackProfileMemberId((current) => (current === member.id ? undefined : member.id));
    setRoleEditorMemberId(undefined);
    setAiRoleEditorMemberId(undefined);
    setMemberActionMenuMemberId(undefined);
    setMemberActionError(undefined);
    setSlackProfileStatus('');
  };

  const handleSlackProfileAction = (member: ChannelMember, action: 'dm' | 'huddle' | 'copy') => {
    if (action === 'dm') {
      setSlackProfileStatus(`已准备给 ${member.name} 的私信草稿。`);
      return;
    }

    if (action === 'huddle') {
      setSlackProfileStatus(`已准备和 ${member.name} 开始一对一 Huddle。`);
      return;
    }

    setSlackProfileStatus(`已复制成员 ID：${member.id}`);
  };

  const submitRoleChange = async (member: ChannelMember) => {
    const nextRole = roleDraft.trim();

    if (!nextRole) {
      setMemberActionError({ memberId: member.id, message: '请输入新的频道角色。' });
      return;
    }

    const error = await handleMemberAction(member.id, () => onUpdateMemberRole(member.id, nextRole));

    if (!error) {
      setRoleEditorMemberId(undefined);
      setRoleDraft('');
    }
  };

  const submitAiRoleChange = async (member: ChannelMember) => {
    const nextRole = aiRoleDraft.trim();

    if (!nextRole) {
      setMemberActionError({ memberId: member.id, message: '请输入 AI 角色定位。' });
      return;
    }

    const error = await handleMemberAction(member.id, () => onUpdateMemberRole(member.id, nextRole, aiModeDraft));

    if (!error) {
      setAiRoleEditorMemberId(undefined);
      setAiRoleDraft('');
      setAiModeDraft('协作');
    }
  };

  const toggleMemberDetail = (member: ChannelMember) => {
    const nextSelectedMemberId = selectedMemberId === member.id ? undefined : member.id;
    setSelectedMemberId(nextSelectedMemberId);

    if (nextSelectedMemberId !== member.id) {
      setExpandedGovernanceMemberId(undefined);
      setRoleEditorMemberId(undefined);
      setAiRoleEditorMemberId(undefined);
      setSlackProfileMemberId(undefined);
      setMemberActionMenuMemberId(undefined);
      setMemberActionError(undefined);
      setSlackProfileStatus('');
    }
  };

  return (
    <section className="channel-card">
      <div className="channel-card-header">
        <Users size={17} aria-hidden="true" />
        <h3>参与人</h3>
        <span>{memberRosterSummary.total}</span>
      </div>
      <label className="member-search-field">
        <Search size={13} aria-hidden="true" />
        <input
          aria-label="搜索参与人"
          onChange={(event) => setMemberSearchQuery(event.target.value)}
          placeholder="搜索姓名、角色、状态"
          type="search"
          value={memberSearchQuery}
        />
      </label>
      <div className="member-filter-bar" aria-label="参与人筛选">
        {[
          { count: memberRosterSummary.total, key: 'all' as const, label: '全部' },
          { count: memberRosterSummary.humans, key: 'human' as const, label: '人员' },
          { count: memberRosterSummary.ai, key: 'ai' as const, label: 'AI' },
          { count: memberRosterSummary.pending, key: 'pending' as const, label: '待确认' },
          { count: memberRosterSummary.externalGuests, key: 'external' as const, label: '外部' },
        ].map((filter) => (
          <button
            className={memberFilter === filter.key ? 'member-filter-button active' : 'member-filter-button'}
            key={filter.key}
            onClick={() => setMemberFilter(filter.key)}
            type="button"
          >
            {filter.label}
            <span>{filter.count}</span>
          </button>
        ))}
      </div>
      {memberRosterSummary.externalGuests > 0 && (
        <section className="member-summary-panel" aria-label="外部成员治理">
          <button
            aria-expanded={isExternalGovernanceExpanded}
            className="member-summary-toggle"
            onClick={() => setIsExternalGovernanceExpanded((current) => !current)}
            type="button"
          >
            <div>
              <span>外部协作治理</span>
              <strong>{`外部 Guest ${memberRosterSummary.externalGuests}`}</strong>
              <small>{`外部组织 ${externalOrgRefs.join('、')} · 待确认 ${pendingExternalGuestCount}`}</small>
            </div>
            {isExternalGovernanceExpanded ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
          </button>
          {isExternalGovernanceExpanded ? (
            <div className="member-external-governance">
              <span>{`外部 Guest ${memberRosterSummary.externalGuests}`}</span>
              <span>{`外部组织 ${externalOrgRefs.join('、')}`}</span>
              <span>{`待确认 ${pendingExternalGuestCount}`}</span>
              <span>邀请状态写入审计：channel.member_invited</span>
            </div>
          ) : (
            <p className="member-summary-note">邀请状态写入审计：channel.member_invited</p>
          )}
        </section>
      )}
      <div className="member-list">
        {visibleParticipants.length === 0 && (
          <p className="empty-note">{memberSearchQuery ? '没有匹配的参与人。' : '当前筛选下没有参与人。'}</p>
        )}
        {visibleParticipants.map((member) => {
          const isPendingInvitation = member.invitationStatus === 'pending';
          const isBusy = memberActionTargetId === member.id;
          const governanceProfile = buildChannelMemberGovernanceProfile(member, governancePolicy);
          const isGovernanceProfileOpen = expandedGovernanceMemberId === member.id;
          const aiRoleEditorModel = buildChannelAiRoleEditorModel(member);
          const isAiRoleEditorOpen = aiRoleEditorMemberId === member.id;
          const isExpanded = selectedMemberId === member.id;
          const roleEditorModel = buildChannelMemberRoleEditorModel(member);
          const isRoleEditorOpen = roleEditorMemberId === member.id;
          const actionError = memberActionError?.memberId === member.id ? memberActionError.message : undefined;
          // 实时在线态优先于静态示例态；未收到实时数据（local 模式）则回落。
          const effectivePresence = presenceMap[member.id] ?? member.presence;
          const presenceLabel =
            effectivePresence === 'online' ? '在线' : effectivePresence === 'away' ? '离开' : effectivePresence;
          const presenceTone =
            effectivePresence === 'online' ? 'positive' : effectivePresence === 'away' ? 'warn' : 'neutral';

          return (
            <div className="member-row" key={member.id}>
              <button
                aria-controls={`member-detail-${member.id}`}
                aria-expanded={isExpanded}
                aria-label={`查看 ${member.name} 成员详情`}
                className={isExpanded ? 'member-summary-button active' : 'member-summary-button'}
                onClick={() => toggleMemberDetail(member)}
                type="button"
              >
                <span className={member.kind === 'ai' ? 'avatar ai-avatar' : 'avatar'}>{member.name.slice(0, 1)}</span>
                <div className="member-detail">
                  <strong>{member.name}</strong>
                  <span>{formatChannelMemberMeta(member)}</span>
                  {member.externalOrgRef && <span>外部协作方：{member.externalOrgRef}</span>}
                </div>
                <div className="member-row-badges">
                  {member.externalOrgRef && <Badge tone="warn">外部 Guest</Badge>}
                  <Badge tone={member.invitationStatus === 'pending' ? 'warn' : presenceTone}>
                    {member.invitationStatus === 'pending' ? '待确认' : presenceLabel}
                  </Badge>
                  <span className="member-row-disclosure">{isExpanded ? '收起' : '查看'}</span>
                </div>
              </button>
              {isExpanded && (
                <div className="member-detail-panel" id={`member-detail-${member.id}`}>
                  <div className="member-controls member-controls-primary">
                    <button
                      aria-label={`${member.name} 用户资料`}
                      className="member-control-button"
                      onClick={() => openSlackProfile(member)}
                      title="查看 Slack 式个人资料"
                      type="button"
                    >
                      <User size={13} aria-hidden="true" />
                      资料
                    </button>
                    <button
                      className="member-control-button"
                      onClick={() =>
                        setExpandedGovernanceMemberId((current) => (current === member.id ? undefined : member.id))
                      }
                      title="查看权限说明"
                      type="button"
                    >
                      <ShieldCheck size={13} aria-hidden="true" />
                      权限
                    </button>
                    {roleEditorModel.canEdit || aiRoleEditorModel.canEdit || canShowActiveMemberControls(member) ? (
                      <div className="member-action-menu-shell">
                        <button
                          aria-label="更多成员操作"
                          aria-expanded={memberActionMenuMemberId === member.id}
                          aria-haspopup="menu"
                          className="member-control-button"
                          onClick={() =>
                            setMemberActionMenuMemberId((current) => (current === member.id ? undefined : member.id))
                          }
                          title="更多成员操作"
                          type="button"
                        >
                          <MoreHorizontal size={13} aria-hidden="true" />
                          更多
                        </button>
                        {memberActionMenuMemberId === member.id ? (
                          <div className="member-action-menu" role="menu" aria-label={`${member.name} 更多成员操作`}>
                            {roleEditorModel.canEdit && canShowActiveMemberControls(member) ? (
                              <button
                                disabled={Boolean(memberActionTargetId)}
                                onClick={() => openRoleEditor(member)}
                                role="menuitem"
                                type="button"
                              >
                                <ShieldCheck size={13} aria-hidden="true" />
                                角色
                              </button>
                            ) : null}
                            {aiRoleEditorModel.canEdit && canShowActiveMemberControls(member) ? (
                              <button
                                disabled={Boolean(memberActionTargetId)}
                                onClick={() => openAiRoleEditor(member)}
                                role="menuitem"
                                type="button"
                              >
                                <Bot size={13} aria-hidden="true" />
                                AI 设置
                              </button>
                            ) : null}
                            {canShowActiveMemberControls(member) ? (
                              <button
                                className="danger"
                                disabled={Boolean(memberActionTargetId)}
                                onClick={() => {
                                  setMemberActionMenuMemberId(undefined);
                                  void handleMemberAction(member.id, () => onRemoveMember(member.id));
                                }}
                                role="menuitem"
                                type="button"
                              >
                                <X size={13} aria-hidden="true" />
                                移出频道
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                  {slackProfileMemberId === member.id && (
                  <section
                    aria-label={`${member.name} 的 Slack 式资料卡`}
                    className="member-slack-profile-card"
                    role="dialog"
                  >
                    <div className="member-slack-profile-heading">
                      <span className={member.kind === 'ai' ? 'avatar ai-avatar' : 'avatar'}>{member.name.slice(0, 1)}</span>
                      <div>
                        <strong>{member.name}</strong>
                        <span>{formatSlackMemberPresence(member)}</span>
                      </div>
                      <button
                        aria-label={`关闭 ${member.name} 资料卡`}
                        className="member-profile-close"
                        onClick={() => setSlackProfileMemberId(undefined)}
                        type="button"
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    </div>
                    <div className="member-slack-profile-meta" aria-label={`${member.name} 资料摘要`}>
                      <span>{member.kind === 'ai' ? 'AI 成员' : '频道成员'}</span>
                      <span>{member.isAdmin ? '频道管理员' : member.role}</span>
                      <span>{member.invitationStatus ?? 'accepted'}</span>
                      {member.externalOrgRef && <span>{member.externalOrgRef}</span>}
                    </div>
                    <p>
                      资料卡复用频道成员状态和治理信息，只准备协作意图；正式成员、权限和外部共享变更仍由下方治理控件处理。
                    </p>
                    <div className="member-slack-profile-actions" aria-label={`${member.name} Slack 式资料动作`}>
                      <button onClick={() => handleSlackProfileAction(member, 'dm')} type="button">
                        <MessageCircle size={14} aria-hidden="true" />
                        发送私信
                      </button>
                      <button onClick={() => handleSlackProfileAction(member, 'huddle')} type="button">
                        <Phone size={14} aria-hidden="true" />
                        开始抱团
                      </button>
                      <button onClick={() => handleSlackProfileAction(member, 'copy')} type="button">
                        <Copy size={14} aria-hidden="true" />
                        复制成员 ID
                      </button>
                    </div>
                    {slackProfileStatus && (
                      <p className="member-slack-profile-status" role="status">
                        {slackProfileStatus}
                      </p>
                    )}
                  </section>
                  )}
                  {isPendingInvitation && (
                    <div className="member-controls" aria-label={`${member.name} 邀请处理`}>
                      <button
                        className="member-control-button positive"
                        disabled={Boolean(memberActionTargetId)}
                        onClick={() => handleMemberAction(member.id, () => onDecideInvitation(member.id, 'accept'))}
                        title="接受频道邀请"
                        type="button"
                      >
                        <UserCheck size={13} aria-hidden="true" />
                        接受
                      </button>
                      <button
                        className="member-control-button"
                        disabled={Boolean(memberActionTargetId)}
                        onClick={() => handleMemberAction(member.id, () => onDecideInvitation(member.id, 'reject'))}
                        title="拒绝频道邀请"
                        type="button"
                      >
                        <X size={13} aria-hidden="true" />
                        拒绝
                      </button>
                      <button
                        className="member-control-button"
                        disabled={Boolean(memberActionTargetId)}
                        onClick={() => handleMemberAction(member.id, () => onDecideInvitation(member.id, 'revoke'))}
                        title="撤回频道邀请"
                        type="button"
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        撤回
                      </button>
                    </div>
                  )}
                  {isAiRoleEditorOpen && (
                  <form
                    className="member-role-editor member-ai-role-editor"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void submitAiRoleChange(member);
                    }}
                  >
                    <label>
                      <span>AI 角色定位</span>
                      <input
                        aria-label={`${member.name} AI 角色定位`}
                        list={`ai-role-options-${member.id}`}
                        onChange={(event) => {
                          setAiRoleDraft(event.target.value);
                          setMemberActionError(undefined);
                        }}
                        placeholder="例如：增长分析"
                        value={aiRoleDraft}
                      />
                      <datalist id={`ai-role-options-${member.id}`}>
                        {aiRoleEditorModel.roleOptions.map((option) => (
                          <option key={option} value={option} />
                        ))}
                      </datalist>
                    </label>
                    <label>
                      <span>参与模式</span>
                      <select
                        aria-label={`${member.name} AI 参与模式`}
                        onChange={(event) => setAiModeDraft(event.target.value as Channel['aiMode'])}
                        value={aiModeDraft}
                      >
                        {aiRoleEditorModel.modeOptions.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p>{aiRoleEditorModel.governanceImpact}</p>
                    <div className="member-role-editor-actions">
                      <button
                        className="member-control-button positive"
                        disabled={Boolean(memberActionTargetId) || !aiRoleDraft.trim()}
                        type="submit"
                      >
                        保存
                      </button>
                      <button
                        className="member-control-button"
                        onClick={() => {
                          setAiRoleEditorMemberId(undefined);
                          setAiRoleDraft('');
                          setAiModeDraft('协作');
                          setMemberActionError(undefined);
                        }}
                        type="button"
                      >
                        取消
                      </button>
                    </div>
                  </form>
                  )}
                  {isRoleEditorOpen && (
                  <form
                    className="member-role-editor"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void submitRoleChange(member);
                    }}
                  >
                    <label>
                      <span>频道角色</span>
                      <input
                        aria-label={`${member.name} 频道角色`}
                        list={`role-options-${member.id}`}
                        onChange={(event) => {
                          setRoleDraft(event.target.value);
                          setMemberActionError(undefined);
                        }}
                        placeholder={roleEditorModel.placeholder}
                        value={roleDraft}
                      />
                      <datalist id={`role-options-${member.id}`}>
                        {roleEditorModel.options.map((option) => (
                          <option key={option} value={option} />
                        ))}
                      </datalist>
                    </label>
                    <p>{roleEditorModel.governanceImpact}</p>
                    <div className="member-role-editor-actions">
                      <button
                        className="member-control-button positive"
                        disabled={Boolean(memberActionTargetId) || !roleDraft.trim()}
                        type="submit"
                      >
                        保存
                      </button>
                      <button
                        className="member-control-button"
                        onClick={() => {
                          setRoleEditorMemberId(undefined);
                          setRoleDraft('');
                          setMemberActionError(undefined);
                        }}
                        type="button"
                      >
                        取消
                      </button>
                    </div>
                  </form>
                  )}
                  {isBusy && <p className="member-action-note">处理中...</p>}
                  {actionError && <p className="member-action-error">{actionError}</p>}
                  {isGovernanceProfileOpen && <MemberGovernanceProfileCard profile={governanceProfile} />}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
