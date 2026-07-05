import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  Bell,
  Bot,
  ChevronDown,
  Copy,
  FileText,
  Folder,
  Headphones,
  ListChecks,
  LogOut,
  Mic,
  MonitorUp,
  MoreHorizontal,
  Phone,
  Search,
  UserCheck,
  UserPlus,
  Video,
  X,
} from 'lucide-react';

import { Badge } from './commonUi';
import type { Channel, ChannelMember, ChannelWorkspace } from '../domain/types';
import type { ChannelToolKey } from '../domain/workspaceNavigation';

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
  memberDirectory = [],
  tabs,
  workspace,
  onAddAiRole,
  onCreateHuddleNote,
  onOpenChannelDetails,
  onOpenFilesDirectory,
  onOpenNotifications,
  onOpenProjectManagementPriority,
  onInviteMember,
  onSelectChannelTool,
  extraActions,
}: {
  channelDisplayName: string;
  memberDirectory?: ChannelMember[];
  /** 单行频道头中并入同一行的频道工作区 tabs。 */
  tabs?: ReactNode;
  workspace: ChannelWorkspace;
  onAddAiRole: (input: ChannelAiRoleRequest) => string | undefined | Promise<string | undefined>;
  onCreateHuddleNote?: () => string | undefined;
  onOpenChannelDetails?: () => void;
  onOpenFilesDirectory?: () => void;
  onOpenNotifications?: () => void;
  /**
   * 仅在真实项目频道（映射到某个优先级项）传入：从项目频道反向跳回项目管理频道的
   * 优先级管理排名，闭合「排序表 → 项目频道 → 排序表」的双向导航。
   */
  onOpenProjectManagementPriority?: () => void;
  onInviteMember: (input: ChannelInviteRequest) => string | undefined | Promise<string | undefined>;
  onSelectChannelTool?: (tab: ChannelToolKey) => void;
  extraActions?: ReactNode;
}) {
  const [isInvitePanelOpen, setIsInvitePanelOpen] = useState(false);
  const [isAiRolePanelOpen, setIsAiRolePanelOpen] = useState(false);
  const [isHuddlePreviewOpen, setIsHuddlePreviewOpen] = useState(false);
  const [isHuddleOptionsOpen, setIsHuddleOptionsOpen] = useState(false);
  const [isChannelMoreOpen, setIsChannelMoreOpen] = useState(false);
  const [isChannelTabManagerOpen, setIsChannelTabManagerOpen] = useState(false);
  const [isHuddleMicOn, setIsHuddleMicOn] = useState(true);
  const [isHuddleVideoOn, setIsHuddleVideoOn] = useState(false);
  const [selectedHuddleScreenSource, setSelectedHuddleScreenSource] = useState('整个屏幕');
  const [headerHuddleStatus, setHeaderHuddleStatus] = useState('');
  const [channelMoreStatus, setChannelMoreStatus] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('协作成员');
  const [inviteError, setInviteError] = useState<string | undefined>();
  const [selectedInviteCandidateId, setSelectedInviteCandidateId] = useState<string | undefined>();
  const [isInviteSubmitting, setIsInviteSubmitting] = useState(false);
  const [aiName, setAiName] = useState('');
  const [aiRole, setAiRole] = useState('研究员');
  const [aiMode, setAiMode] = useState<Channel['aiMode']>('协作');
  const [aiRoleError, setAiRoleError] = useState<string | undefined>();
  const [isAiRoleSubmitting, setIsAiRoleSubmitting] = useState(false);
  const channelAdminNames = workspace.admins.map((member) => member.name).join('、') || '频道管理员';
  const huddleActorName = workspace.admins[0]?.name ?? workspace.participants[0]?.name ?? '我';
  const canInvite = inviteName.trim().length > 0;
  const canAddAiRole = aiRole.trim().length > 0;
  const huddleDeviceLabel = 'MacBook Pro 麦克风 / 扬声器（系统默认）';
  const currentHumanMemberNames = useMemo(
    () =>
      new Set(
        [...workspace.admins, ...workspace.participants]
          .filter((member) => member.kind === 'human')
          .map((member) => member.name),
      ),
    [workspace.admins, workspace.participants],
  );
  const inviteCandidates = useMemo(() => {
    const candidatesByName = new Map<string, ChannelMember>();

    for (const member of memberDirectory) {
      if (member.kind !== 'human' || currentHumanMemberNames.has(member.name) || candidatesByName.has(member.name)) {
        continue;
      }

      candidatesByName.set(member.name, member);
    }

    return Array.from(candidatesByName.values()).sort((left, right) => left.name.localeCompare(right.name, 'zh-Hans-CN'));
  }, [currentHumanMemberNames, memberDirectory]);
  const normalizedInviteQuery = inviteName.trim().toLowerCase();
  const visibleInviteCandidates = inviteCandidates
    .filter((member) => {
      if (!normalizedInviteQuery) {
        return true;
      }

      return `${member.name} ${member.role} ${member.channelId}`.toLowerCase().includes(normalizedInviteQuery);
    })
    .slice(0, 6);

  const closeChannelMorePanels = () => {
    setIsChannelMoreOpen(false);
    setIsChannelTabManagerOpen(false);
  };

  const closeHuddlePanels = () => {
    setIsHuddlePreviewOpen(false);
    setIsHuddleOptionsOpen(false);
  };

  const handleStartHeaderHuddle = () => {
    const noteId = onCreateHuddleNote?.();

    setHeaderHuddleStatus(
      noteId
        ? `Huddle 预览已确认，会议记录 ${noteId} 已生成。`
        : 'Huddle 预览已确认，等待会议记录生成。',
    );
    closeHuddlePanels();
  };

  const handleChannelMoreAction = (action: 'details' | 'notifications' | 'copy' | 'files' | 'move' | 'leave') => {
    if (action === 'details') {
      onOpenChannelDetails?.();
      setChannelMoreStatus('已打开 Slack 式频道详情。');
      closeChannelMorePanels();
      return;
    }

    if (action === 'notifications') {
      onOpenNotifications?.();
      setChannelMoreStatus('已打开频道通知设置提示。');
      closeChannelMorePanels();
      return;
    }

    if (action === 'files') {
      onOpenFilesDirectory?.();
      setChannelMoreStatus('已打开频道文件目录。');
      closeChannelMorePanels();
      return;
    }

    if (action === 'copy') {
      setChannelMoreStatus(`已复制频道链接：signalhub://channels/${workspace.channel.id}`);
      closeChannelMorePanels();
      return;
    }

    setChannelMoreStatus(
      action === 'move'
        ? '移动频道需要频道管理员确认；已保留为治理意图。'
        : '离开频道属于成员治理动作；请在参与人治理中确认。',
    );
    closeChannelMorePanels();
  };

  const handleChannelToolSelect = (tab: ChannelToolKey) => {
    onSelectChannelTool?.(tab);
    setChannelMoreStatus(tab === 'canvas' ? '已切换到频道 Canvas 标签页。' : '已切换到频道 Lists 标签页。');
    closeChannelMorePanels();
  };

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
      setSelectedInviteCandidateId(undefined);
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
    <div className="channel-header single-row">
      <div className="channel-header-primary">
        <button
          aria-label={`打开 ${channelDisplayName} 频道详情`}
          className="channel-header-name"
          onClick={() => {
            onOpenChannelDetails?.();
            closeChannelMorePanels();
            closeHuddlePanels();
          }}
          title="打开频道详情"
          type="button"
        >
          <h2>{channelDisplayName}</h2>
          <ChevronDown size={13} aria-hidden="true" />
        </button>
        <Badge tone="accent">{workspace.channel.type}</Badge>
        <p className="channel-header-topic" title={workspace.channel.summary}>
          {workspace.channel.summary}
        </p>
        {onOpenProjectManagementPriority ? (
          <button
            aria-label={`从 ${channelDisplayName} 回到优先级管理排名`}
            className="secondary-action compact channel-header-priority-return"
            onClick={onOpenProjectManagementPriority}
            title="回到项目管理频道的优先级管理排名"
            type="button"
          >
            <ListChecks size={14} aria-hidden="true" />
            回优先级管理
          </button>
        ) : null}
      </div>
      {tabs ? <div className="channel-header-tabs">{tabs}</div> : null}
      <div className="channel-header-actions">
        <div className="avatar-stack" aria-label="频道参与人">
          {workspace.participants.slice(0, 5).map((member) => (
            <span className={member.kind === 'ai' ? 'avatar ai-avatar' : 'avatar'} key={member.id}>
              {member.name.slice(0, 1)}
            </span>
          ))}
        </div>
        <div className="channel-header-huddle-actions" aria-label="Slack 式频道 Huddle">
          <button
            aria-label={`开始在 ${channelDisplayName} 中抱团`}
            className="secondary-action"
            onClick={() => {
              setIsHuddlePreviewOpen(true);
              setIsHuddleOptionsOpen(false);
              closeChannelMorePanels();
              setIsInvitePanelOpen(false);
              setIsAiRolePanelOpen(false);
            }}
            title="开始抱团"
            type="button"
          >
            <Headphones size={15} aria-hidden="true" />
            抱团
          </button>
          <button
            aria-label="更多抱团选项"
            className={isHuddleOptionsOpen ? 'icon-button active' : 'icon-button'}
            onClick={() => {
              setIsHuddleOptionsOpen((isOpen) => !isOpen);
              setIsHuddlePreviewOpen(false);
              closeChannelMorePanels();
            }}
            title="更多抱团选项"
            type="button"
          >
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        </div>
        {extraActions ? <div className="channel-header-extra-actions">{extraActions}</div> : null}
        <div className="channel-admin-actions">
          <button
            aria-label="邀请成员"
            className={isInvitePanelOpen ? 'icon-button active channel-header-command' : 'icon-button channel-header-command'}
            onClick={() => {
              setIsInvitePanelOpen((isOpen) => !isOpen);
              setIsAiRolePanelOpen(false);
              closeHuddlePanels();
              closeChannelMorePanels();
              setInviteError(undefined);
            }}
            title="邀请成员"
            type="button"
          >
            <UserPlus size={15} aria-hidden="true" />
            <span className="sr-only">邀请成员</span>
          </button>
          <button
            aria-label="添加 AI 角色"
            className={isAiRolePanelOpen ? 'icon-button active channel-header-command' : 'icon-button channel-header-command'}
            onClick={() => {
              setIsAiRolePanelOpen((isOpen) => !isOpen);
              setIsInvitePanelOpen(false);
              closeHuddlePanels();
              closeChannelMorePanels();
              setAiRoleError(undefined);
            }}
            title="添加 AI 角色"
            type="button"
          >
            <Bot size={15} aria-hidden="true" />
            <span className="sr-only">添加 AI 角色</span>
          </button>
          <button
            aria-label="更多频道操作"
            className={isChannelMoreOpen ? 'icon-button active' : 'icon-button'}
            onClick={() => {
              setIsChannelMoreOpen((isOpen) => !isOpen);
              setIsChannelTabManagerOpen(false);
              closeHuddlePanels();
              setIsInvitePanelOpen(false);
              setIsAiRolePanelOpen(false);
            }}
            title="更多频道操作"
            type="button"
          >
            <MoreHorizontal size={16} aria-hidden="true" />
          </button>
        </div>
        {(isChannelMoreOpen || headerHuddleStatus || channelMoreStatus) && (
          <div className="channel-header-floating-layer">
            {isChannelMoreOpen && (
              <section className="channel-header-more-menu">
                <div className="channel-header-more-heading">
                  <div>
                    <span>更多频道操作</span>
                    <strong>{`# ${channelDisplayName}`}</strong>
                    <small className="channel-header-more-meta">
                      {`${workspace.channel.type} · AI ${workspace.channel.aiMode} · ${workspace.channel.status}`}
                    </small>
                  </div>
                  <button aria-label="关闭频道更多操作" className="icon-button" onClick={closeChannelMorePanels} type="button">
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
                <div aria-label="Slack 式频道更多操作" className="channel-header-more-list" role="menu">
                  <button onClick={() => handleChannelMoreAction('details')} role="menuitem" type="button">
                    <FileText size={15} aria-hidden="true" />
                    <strong>频道详情</strong>
                    <small>打开右侧详情栏和常用入口</small>
                  </button>
                  <button onClick={() => handleChannelMoreAction('notifications')} role="menuitem" type="button">
                    <Bell size={15} aria-hidden="true" />
                    <strong>通知设置</strong>
                    <small>配置频道通知优先级</small>
                  </button>
                  <button
                    aria-expanded={isChannelTabManagerOpen}
                    aria-haspopup="menu"
                    onClick={() => setIsChannelTabManagerOpen((isOpen) => !isOpen)}
                    role="menuitem"
                    type="button"
                  >
                    <Folder size={15} aria-hidden="true" />
                    <strong>管理标签页和文件</strong>
                    <small>打开 Canvas、Lists 或文件目录</small>
                  </button>
                  <button onClick={() => handleChannelMoreAction('copy')} role="menuitem" type="button">
                    <Copy size={15} aria-hidden="true" />
                    <strong>复制频道链接</strong>
                    <small>生成 SignalHub 本地引用链接</small>
                  </button>
                  <button onClick={() => handleChannelMoreAction('move')} role="menuitem" type="button">
                    <MonitorUp size={15} aria-hidden="true" />
                    <strong>移动频道</strong>
                    <small>保留为管理员治理意图</small>
                  </button>
                  <button onClick={() => handleChannelMoreAction('leave')} role="menuitem" type="button">
                    <LogOut size={15} aria-hidden="true" />
                    <strong>离开频道</strong>
                    <small>成员变更仍走参与人治理</small>
                  </button>
                </div>
                {isChannelTabManagerOpen && (
                  <div className="channel-header-tab-manager" aria-label="频道标签页管理">
                    <button onClick={() => handleChannelToolSelect('canvas')} type="button">
                      <FileText size={14} aria-hidden="true" />
                      打开 Canvas
                    </button>
                    <button onClick={() => handleChannelToolSelect('lists')} type="button">
                      <Folder size={14} aria-hidden="true" />
                      打开 Lists
                    </button>
                    <button onClick={() => handleChannelMoreAction('files')} type="button">
                      <Folder size={14} aria-hidden="true" />
                      打开文件目录
                    </button>
                  </div>
                )}
              </section>
            )}
            {headerHuddleStatus && (
              <p className="channel-header-huddle-status" role="status">
                {headerHuddleStatus}
              </p>
            )}
            {channelMoreStatus && (
              <p className="channel-header-more-status" role="status">
                {channelMoreStatus}
              </p>
            )}
          </div>
        )}
        {isHuddleOptionsOpen && (
          <div className="channel-header-huddle-modal-backdrop">
            <section
              aria-label="更多 Huddle 选项"
              aria-modal="true"
              className="channel-header-huddle-options"
              role="dialog"
            >
              <button
                onClick={() => {
                  setIsHuddleMicOn(true);
                  setIsHuddleVideoOn(false);
                  setIsHuddlePreviewOpen(true);
                  setIsHuddleOptionsOpen(false);
                }}
                type="button"
              >
                <Mic size={15} aria-hidden="true" />
                <strong>仅音频</strong>
                <small>进入预览后保持摄像头关闭</small>
              </button>
              <button
                onClick={() => {
                  setSelectedHuddleScreenSource('窗口');
                  setIsHuddlePreviewOpen(true);
                  setIsHuddleOptionsOpen(false);
                }}
                type="button"
              >
                <MonitorUp size={15} aria-hidden="true" />
                <strong>共享屏幕</strong>
                <small>选择屏幕、窗口或浏览器标签页</small>
              </button>
              <button
                onClick={() => {
                  setIsHuddlePreviewOpen(true);
                  setIsHuddleOptionsOpen(false);
                }}
                type="button"
              >
                <MoreHorizontal size={15} aria-hidden="true" />
                <strong>更多选项</strong>
                <small>查看设备、AI 笔记和消息列设置</small>
              </button>
            </section>
          </div>
        )}
        {isHuddlePreviewOpen && (
          <div className="channel-header-huddle-modal-backdrop">
            <section
              aria-label="Slack Huddle 预览"
              aria-modal="true"
              className="channel-header-huddle-preview"
              role="dialog"
            >
              <div className="channel-header-huddle-preview-heading">
                <div>
                  <span>Slack - 抱团预览</span>
                  <h3>{`开始在 # ${channelDisplayName} 中抱团`}</h3>
                </div>
                <button aria-label="关闭 Huddle 预览" className="icon-button" onClick={closeHuddlePanels} type="button">
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
              <div className={isHuddleVideoOn ? 'huddle-preview-stage video-on' : 'huddle-preview-stage'}>
                {isHuddleVideoOn ? (
                  <span>视频预览</span>
                ) : (
                  <strong>{huddleActorName.slice(0, 1)}</strong>
                )}
              </div>
              <div className="huddle-preview-toggles" aria-label="Huddle 设备开关">
                <button
                  className={isHuddleMicOn ? 'active' : undefined}
                  onClick={() => setIsHuddleMicOn((isOn) => !isOn)}
                  type="button"
                >
                  <Mic size={15} aria-hidden="true" />
                  {isHuddleMicOn ? '麦克风开' : '麦克风关'}
                </button>
                <button
                  className={isHuddleVideoOn ? 'active' : undefined}
                  onClick={() => setIsHuddleVideoOn((isOn) => !isOn)}
                  type="button"
                >
                  <Video size={15} aria-hidden="true" />
                  {isHuddleVideoOn ? '视频开' : '视频关'}
                </button>
              </div>
              <div className="huddle-preview-device-grid">
                <div>
                  <span>音频设备</span>
                  <strong>{huddleDeviceLabel}</strong>
                </div>
                <div>
                  <span>摄像头</span>
                  <strong>FaceTime 高清相机</strong>
                </div>
              </div>
              <div className="huddle-preview-screen-picker" aria-label="Huddle 屏幕共享选择">
                {['整个屏幕', '窗口', 'Chrome 标签页'].map((source) => (
                  <button
                    className={selectedHuddleScreenSource === source ? 'active' : undefined}
                    key={source}
                    onClick={() => setSelectedHuddleScreenSource(source)}
                    type="button"
                  >
                    <MonitorUp size={15} aria-hidden="true" />
                    {source}
                  </button>
                ))}
              </div>
              <p className="governance-inline-note">
                预览层只生成本地会议记录草稿，不请求麦克风、摄像头或屏幕共享权限。
              </p>
              <div className="huddle-preview-actions">
                <button className="ghost-action compact-action" onClick={closeHuddlePanels} type="button">
                  取消
                </button>
                <button className="primary-action compact" onClick={handleStartHeaderHuddle} type="button">
                  <Phone size={14} aria-hidden="true" />
                  发起抱团并生成会议记录
                </button>
              </div>
            </section>
          </div>
        )}
        {isInvitePanelOpen && (
          <div className="channel-header-invite-modal-backdrop">
            <form
              aria-label="邀请成员"
              aria-modal="true"
              className="invite-panel invite-modal"
              onSubmit={handleInviteSubmit}
              role="dialog"
            >
              <div className="invite-modal-heading">
                <div>
                  <span>成员邀请</span>
                  <h3>搜索并加入频道</h3>
                </div>
                <button
                  aria-label="关闭邀请成员"
                  className="icon-button"
                  onClick={() => {
                    setIsInvitePanelOpen(false);
                    setInviteError(undefined);
                  }}
                  type="button"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
              <p className="governance-inline-note">
                成员邀请由 {channelAdminNames} 确认；未授权请求会进入后台人工审批。
              </p>
              <div className="invite-grid">
                <label className="invite-field invite-search-field">
                  <span>成员姓名</span>
                  <span>
                    <Search size={14} aria-hidden="true" />
                    <input
                      aria-label="成员姓名"
                      onChange={(event) => {
                        setInviteName(event.target.value);
                        setSelectedInviteCandidateId(undefined);
                        setInviteError(undefined);
                      }}
                      placeholder="搜索姓名、角色或所属频道"
                      value={inviteName}
                    />
                  </span>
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
              <div className="invite-candidate-list" aria-label="可邀请成员">
                {visibleInviteCandidates.length > 0 ? (
                  visibleInviteCandidates.map((member) => (
                    <button
                      aria-label={`选择 ${member.name}`}
                      className={selectedInviteCandidateId === member.id ? 'active' : undefined}
                      key={member.id}
                      onClick={() => {
                        setInviteName(member.name);
                        setInviteRole(member.role || '协作成员');
                        setSelectedInviteCandidateId(member.id);
                        setInviteError(undefined);
                      }}
                      type="button"
                    >
                      <span className="invite-candidate-avatar">{member.name.slice(0, 1)}</span>
                      <span>
                        <strong>{member.name}</strong>
                        <small>{`${member.role} · ${member.presence === 'online' ? '在线' : '稍后通知'}`}</small>
                      </span>
                      {selectedInviteCandidateId === member.id ? <UserCheck size={15} aria-hidden="true" /> : null}
                    </button>
                  ))
                ) : (
                  <p>没有匹配成员，可继续发送手动邀请。</p>
                )}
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
          </div>
        )}
        {isAiRolePanelOpen && (
          <div className="channel-header-ai-role-modal-backdrop">
            <form
              aria-label="添加 AI 角色"
              aria-modal="true"
              className="invite-panel ai-role-panel ai-role-modal"
              onSubmit={handleAiRoleSubmit}
              role="dialog"
            >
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
          </div>
        )}
      </div>
    </div>
  );
}
