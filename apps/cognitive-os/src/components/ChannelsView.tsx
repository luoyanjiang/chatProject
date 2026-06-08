import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Bot, FileText, MessageSquareText, Send, UserPlus, X } from 'lucide-react';

import { ChannelDiscussionGroupCards } from './ChannelDiscussionGroupCards';
import { ChannelMessageBubble } from './ChannelMessageBubble';
import { ChannelParticipantsCard } from './ChannelParticipantsCard';
import { ChannelPinnedItemsCard } from './ChannelPinnedItemsCard';
import { ChannelThreadDrawer } from './ChannelThreadDrawer';
import { ChannelWorkspaceTabs } from './ChannelWorkspaceTabs';
import { ChannelCanvasSurface, ChannelListsSurface, type ChannelCanvasBlockPatch, type ChannelCanvasPatch, type ChannelListCreateOptions, type ChannelListItemPatch, type ChannelListPatch } from './ChannelWorkArtifacts';
import { ChannelSmartPanel } from './ChannelInsightPanels';
import { Badge } from './commonUi';
import { SignalHubHuddleNotesView } from './SignalHubHuddleNotesView';
import { SignalHubWorkflowTemplates } from './SignalHubWorkflowTemplates';
import { formatChannelDocumentTitle, type ChannelCanvasRoleAgentKey } from './channelWorkArtifactModel';
import {
  buildChannelDailyInsight,
  type IdeaCandidateFeedbackCounts,
  type IdeaCandidateFeedbackKind,
} from '../domain/channelInsights';
import type { ChannelInvitationDecision } from '../domain/channelParticipants';
import { getChannelNavigationLabel } from '../domain/channelNavigation';
import { isChannelToolTab, type ChannelLifecycleStageKey, type ChannelWorkspaceTabKey } from '../domain/workspaceNavigation';
import type { CognitiveOsBackendCommandApi } from '../domain/backendApi';
import { buildChannelWorkflowCommandPreview, type ChannelWorkflowCommandPreview } from '../domain/channelWorkflowCommands';
import type { WorkflowTemplateDefinition, WorkflowTemplateId } from '../domain/workflowCommands';
import type { ChannelAttentionRailItem } from '../domain/channelAttention';
import type {
  ActionItem,
  Channel,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelGovernancePolicy,
  ChannelHuddleNote,
  ChannelIdeaCandidate,
  ChannelKnowledgePacket,
  ChannelMember,
  ChannelMessage,
  ChannelSmartLinkKey,
  ChannelSummarySnapshot,
  ChannelWorkspace,
  ExternalInformationScanDigest,
  ExternalInformationSource,
  ExternalScannerJob,
  KnowledgeCandidate,
  LearningLoopReview,
  ManagedAgentDefinition,
} from '../domain/types';

export interface ChannelInviteRequest {
  memberName: string;
  role?: string;
}

export interface ChannelAiRoleRequest {
  aiMode?: Channel['aiMode'];
  aiName?: string;
  role?: string;
}

export function ChannelsView({
  activeLifecycleStage,
  activeTab,
  activeSmartLink,
  actions,
  documentAgentApi,
  externalScanDigest,
  externalScannerJobs,
  externalSources,
  governancePolicy,
  huddleNotes,
  ideaCandidate,
  ideaCandidateFeedbackCounts,
  knowledgeCandidates,
  knowledgePacket,
  learningReview,
  attentionItems,
  managedAgents,
  signalLinkedChannelMessageIds,
  currentActorId,
  setActiveSmartLink,
  summary,
  workspace,
  onAddAiRole,
  onCreateCanvasBlockFromDiscussion,
  onCreateCanvasBlockFromMessage,
  onCreateCanvas,
  onCreateCanvasBlock,
  onCreateDailyDiff,
  onCreateDiscussion,
  onCreateExperimentListItem,
  onCreateExternalSource,
  onCreateHuddleNote,
  onCreateList,
  onCreateListItem,
  onCopyCanvas,
  onDeleteCanvas,
  onDeleteCanvasBlock,
  onDeleteListItem,
  onCreateThread,
  onDecideInvitation,
  onExecuteWorkflowCommand,
  onInviteMember,
  onMarkMessageAsSignal,
  onPinMessage,
  onQueueExternalScanJob,
  onReadThread,
  onGenerateHuddleListItems,
  onGenerateHuddleOpportunityDraft,
  onPromoteApprovedActionToIdea,
  onPromoteDailyDiffAction,
  onQueueWorkflowTemplate,
  onRemoveMember,
  onSelectTab,
  onReviewIdeaCandidate,
  onReviewKnowledgePacket,
  onRecordIdeaCandidateFeedback,
  onSendMessage,
  onToggleMessageReaction,
  onUpdateCanvas,
  onUpdateCanvasBlock,
  onUpdateList,
  onUpdateListItem,
  onToggleMessageLater,
  onToggleMessageSaved,
  onUpdateMemberRole,
  pendingCanvasFocusCanvasId,
  pendingListFocusItemId,
  onCanvasFocusSettled,
  onListFocusSettled,
  workflowTemplates,
  showTabbar = true,
}: {
  activeLifecycleStage: ChannelLifecycleStageKey;
  activeTab: ChannelWorkspaceTabKey;
  activeSmartLink: ChannelSmartLinkKey;
  actions: ActionItem[];
  documentAgentApi?: Pick<CognitiveOsBackendCommandApi, 'generateDocumentAgentDraft'>;
  externalScanDigest: ExternalInformationScanDigest;
  externalScannerJobs: ExternalScannerJob[];
  externalSources: ExternalInformationSource[];
  governancePolicy: ChannelGovernancePolicy;
  huddleNotes: ChannelHuddleNote[];
  ideaCandidate: ChannelIdeaCandidate;
  ideaCandidateFeedbackCounts: IdeaCandidateFeedbackCounts;
  knowledgeCandidates: KnowledgeCandidate[];
  knowledgePacket: ChannelKnowledgePacket;
  learningReview: LearningLoopReview;
  attentionItems: ChannelAttentionRailItem[];
  managedAgents: ManagedAgentDefinition[];
  signalLinkedChannelMessageIds: Set<string>;
  currentActorId: string;
  setActiveSmartLink: (smartLink: ChannelSmartLinkKey) => void;
  summary: ChannelSummarySnapshot;
  workspace: ChannelWorkspace;
  onAddAiRole: (input: ChannelAiRoleRequest) => string | undefined | Promise<string | undefined>;
  onCreateCanvasBlockFromDiscussion: (discussion: ChannelDiscussion) => void;
  onCreateCanvasBlockFromMessage: (message: ChannelMessage, canvasId?: string) => void;
  onCreateCanvas: () => string | undefined;
  onCreateCanvasBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onCreateDailyDiff: () => void;
  onCreateDiscussion: (message: ChannelMessage) => void;
  onCreateExperimentListItem: (message: ChannelMessage, listId?: string) => void;
  onCreateExternalSource: () => void;
  onCreateHuddleNote: () => string | undefined;
  onCreateList: (options?: ChannelListCreateOptions) => string | undefined;
  onCreateListItem: (listId: string, options?: { preserveActiveTab?: boolean }) => string | undefined;
  onCopyCanvas: (canvasId: string) => string | undefined;
  onDeleteCanvas: (canvasId: string) => void;
  onDeleteCanvasBlock: (blockId: string) => void;
  onDeleteListItem: (itemId: string) => void;
  onCreateThread: (message: ChannelMessage) => void;
  onDecideInvitation: (
    memberId: string,
    decision: ChannelInvitationDecision,
  ) => string | undefined | Promise<string | undefined>;
  onExecuteWorkflowCommand: (
    preview: ChannelWorkflowCommandPreview,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
  ) => ChannelSmartLinkKey | undefined;
  onInviteMember: (input: ChannelInviteRequest) => string | undefined | Promise<string | undefined>;
  onMarkMessageAsSignal: (message: ChannelMessage) => void;
  onPinMessage: (message: ChannelMessage) => void;
  onQueueExternalScanJob: (sourceId?: string) => void;
  onReadThread: (threadId: string) => void;
  onGenerateHuddleListItems: (noteId: string) => void;
  onGenerateHuddleOpportunityDraft: (noteId: string) => void;
  onPromoteApprovedActionToIdea: (actionId: string) => void;
  onPromoteDailyDiffAction: (diffId: string) => void;
  onQueueWorkflowTemplate: (templateId: WorkflowTemplateId) => void;
  onRemoveMember: (memberId: string) => string | undefined | Promise<string | undefined>;
  onSelectTab: (tab: ChannelWorkspaceTabKey) => void;
  onReviewIdeaCandidate: (decision: 'accept' | 'reject') => void;
  onReviewKnowledgePacket: (decision: 'approve' | 'reject') => void;
  onRecordIdeaCandidateFeedback: (reaction: IdeaCandidateFeedbackKind) => void;
  onSendMessage: (
    content: string,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
  ) => ChannelSmartLinkKey | undefined;
  onToggleMessageReaction: (message: ChannelMessage, reactionKey: string) => void;
  onToggleMessageLater: (message: ChannelMessage) => void;
  onToggleMessageSaved: (message: ChannelMessage) => void;
  onUpdateCanvas: (canvasId: string, patch: ChannelCanvasPatch) => void;
  onUpdateCanvasBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  onUpdateList: (listId: string, patch: ChannelListPatch) => void;
  onUpdateListItem: (itemId: string, patch: ChannelListItemPatch) => void;
  onUpdateMemberRole: (
    memberId: string,
    role: string,
    aiMode?: Channel['aiMode'],
  ) => string | undefined | Promise<string | undefined>;
  pendingCanvasFocusCanvasId?: string;
  pendingListFocusItemId?: string;
  workflowTemplates: WorkflowTemplateDefinition[];
  onCanvasFocusSettled?: (canvasId: string) => void;
  onListFocusSettled?: (itemId: string) => void;
  showTabbar?: boolean;
}) {
  const [draftMessage, setDraftMessage] = useState('');
  const [replyToMessageId, setReplyToMessageId] = useState<string | undefined>();
  const [isSharedPostPanelOpen, setIsSharedPostPanelOpen] = useState(false);
  const [sharedPostTitle, setSharedPostTitle] = useState('');
  const [sharedPostUrl, setSharedPostUrl] = useState('');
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
  const [documentInsertionMessageId, setDocumentInsertionMessageId] = useState<string | undefined>();
  const [listInsertionMessageId, setListInsertionMessageId] = useState<string | undefined>();
  const [activeThreadRootMessageId, setActiveThreadRootMessageId] = useState<string | undefined>();
  const [threadReplyDraft, setThreadReplyDraft] = useState('');
  const [activeDiscussionGroupId, setActiveDiscussionGroupId] = useState('budget-narrative');
  const [discussionGroupAiRoleKeys, setDiscussionGroupAiRoleKeys] = useState<ChannelCanvasRoleAgentKey[]>([]);
  const [isDiscussionGroupAiPickerOpen, setIsDiscussionGroupAiPickerOpen] = useState(false);
  const relatedDiffs = workspace.relatedDiffs;
  const relatedTopics = workspace.relatedTopics;
  const activeLists = workspace.lists.filter((list) => list.status === 'active');
  const activeCanvases = workspace.canvases.filter((canvas) => canvas.status === 'active');
  const channelMembersById = new Map(
    [...workspace.admins, ...workspace.participants, ...workspace.aiParticipants].map((member) => [member.id, member]),
  );
  const channelDiscussionGroups = [
    { id: 'budget-narrative', label: '预算审批叙事', count: workspace.discussions.length + 1 },
    { id: 'customer-samples', label: '客户样本', count: workspace.messages.filter((message) => message.content.includes('客户')).length },
    { id: 'roi-materials', label: 'ROI材料', count: workspace.messages.filter((message) => /roi/i.test(message.content)).length },
  ];
  const activeDiscussionGroup =
    channelDiscussionGroups.find((group) => group.id === activeDiscussionGroupId) ?? channelDiscussionGroups[0];
  const listIdsByMessageId = new Map<string, Set<string>>();
  for (const item of workspace.listItems) {
    const messageRefs = item.sourceRefs.filter((ref) => ref.startsWith('message:'));
    for (const ref of messageRefs) {
      const messageId = ref.slice('message:'.length);
      const listIds = listIdsByMessageId.get(messageId) ?? new Set<string>();
      listIds.add(item.listId);
      listIdsByMessageId.set(messageId, listIds);
    }
  }
  const canvasIdsByMessageId = new Map<string, Set<string>>();
  for (const block of workspace.canvasBlocks) {
    const messageRefs = block.sourceRefs.filter((ref) => ref.startsWith('message:'));
    for (const ref of messageRefs) {
      const messageId = ref.slice('message:'.length);
      const canvasIds = canvasIdsByMessageId.get(messageId) ?? new Set<string>();
      canvasIds.add(block.canvasId);
      canvasIdsByMessageId.set(messageId, canvasIds);
    }
  }
  const listInsertionMessage = workspace.messages.find((message) => message.id === listInsertionMessageId);
  const documentInsertionMessage = workspace.messages.find((message) => message.id === documentInsertionMessageId);
  const activeThreadRootMessage = activeThreadRootMessageId
    ? workspace.messages.find((message) => message.id === activeThreadRootMessageId)
    : undefined;
  const activeThread = activeThreadRootMessage
    ? workspace.threads.find((thread) => thread.rootMessageId === activeThreadRootMessage.id)
    : undefined;
  const activeThreadReplies = activeThreadRootMessage
    ? workspace.messages
        .filter((message) => message.replyToMessageId === activeThreadRootMessage.id)
        .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    : [];
  const canvasBlockDiscussionIds = new Set(
    workspace.canvasBlocks
      .flatMap((block) => block.sourceRefs)
      .filter((ref) => ref.startsWith('discussion:'))
      .map((ref) => ref.slice('discussion:'.length)),
  );
  const replyToMessage = replyToMessageId
    ? workspace.messages.find((message) => message.id === replyToMessageId)
    : undefined;
  const channelAdminNames = workspace.admins.map((member) => member.name).join('、') || '频道管理员';
  const sharedPost = sharedPostTitle.trim()
    ? {
        title: sharedPostTitle.trim(),
        ...(sharedPostUrl.trim() ? { url: sharedPostUrl.trim() } : {}),
      }
    : undefined;
  const commandPreview = useMemo(() => buildChannelWorkflowCommandPreview(draftMessage), [draftMessage]);
  const canSend = commandPreview ? commandPreview.isReady : draftMessage.trim().length > 0 || Boolean(sharedPost);
  const canInvite = inviteName.trim().length > 0;
  const canAddAiRole = aiRole.trim().length > 0;
  const canSendThreadReply = Boolean(activeThreadRootMessage && threadReplyDraft.trim());
  const channelDisplayName = getChannelNavigationLabel(workspace.channel);
  const isToolFullscreenTab = isChannelToolTab(activeTab);
  const handleAddDiscussionGroupAiRole = (roleKey: ChannelCanvasRoleAgentKey) => {
    setDiscussionGroupAiRoleKeys((current) => (current.includes(roleKey) ? current : [...current, roleKey]));
    setIsDiscussionGroupAiPickerOpen(false);
  };

  useEffect(() => {
    if (activeThread?.id) {
      onReadThread(activeThread.id);
    }
  }, [activeThread?.id, onReadThread]);

  const dailyInsight = buildChannelDailyInsight({
    candidate: ideaCandidate,
    externalDigest: externalScanDigest,
    externalSignals: externalScanDigest.signals,
    now: summary.updatedAt,
    summary,
    workspace,
  });

  const handleSubmit = () => {
    if (!canSend) {
      return;
    }

    const outgoingContent = draftMessage.trim() || sharedPost?.title || '';
    const smartLink = commandPreview
      ? onExecuteWorkflowCommand(commandPreview, replyToMessage?.id, sharedPost)
      : onSendMessage(outgoingContent, replyToMessage?.id, sharedPost);
    setDraftMessage('');
    setReplyToMessageId(undefined);
    setSharedPostTitle('');
    setSharedPostUrl('');
    setIsSharedPostPanelOpen(false);
    if (smartLink) {
      setActiveSmartLink(smartLink);
    }
  };

  const handleOpenThread = (message: ChannelMessage) => {
    setActiveThreadRootMessageId(message.id);
    onCreateThread(message);
  };

  const handleThreadReplySubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!activeThreadRootMessage || !canSendThreadReply) {
      return;
    }

    onSendMessage(threadReplyDraft.trim(), activeThreadRootMessage.id);
    setThreadReplyDraft('');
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
    <section
      className={isToolFullscreenTab ? 'channel-workspace-shell tool-fullscreen' : 'channel-workspace-shell'}
      aria-label={`${channelDisplayName} 频道工作区`}
    >
      {showTabbar && (
        <ChannelWorkspaceTabs
          activeTab={activeTab}
          activeLifecycleStage={activeLifecycleStage}
          smartLinks={workspace.smartLinks}
          workspace={workspace}
          onSelectTab={onSelectTab}
        />
      )}

      <div className={isToolFullscreenTab ? 'channel-workspace tool-fullscreen' : 'channel-workspace'}>
      <div className="channel-main">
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

        <section className="channel-attention-rail" aria-label="频道关注事项">
          {attentionItems.map((item) => (
            <button className="attention-rail-item" key={item.key} type="button">
              <span>{item.label}</span>
              <strong>{item.count}</strong>
            </button>
          ))}
        </section>

        {activeTab === 'canvas' ? (
          <ChannelCanvasSurface
            documentAgentApi={documentAgentApi}
            focusCanvasId={pendingCanvasFocusCanvasId}
            managedAgents={managedAgents}
            workspace={workspace}
            onCreateCanvas={onCreateCanvas}
            onCreateBlock={onCreateCanvasBlock}
            onCreateList={(options) => onCreateList(options)}
            onCreateListItem={(listId) => onCreateListItem(listId, { preserveActiveTab: true })}
            onCopyCanvas={onCopyCanvas}
            onDeleteCanvas={onDeleteCanvas}
            onDeleteBlock={onDeleteCanvasBlock}
            onFocusCanvasSettled={onCanvasFocusSettled}
            onUpdateBlock={onUpdateCanvasBlock}
            onUpdateCanvas={onUpdateCanvas}
            onUpdateList={onUpdateList}
            onUpdateListItem={onUpdateListItem}
          />
        ) : activeTab === 'lists' ? (
          <ChannelListsSurface
            focusItemId={pendingListFocusItemId}
            workspace={workspace}
            onCreateList={onCreateList}
            onCreateItem={onCreateListItem}
            onDeleteItem={onDeleteListItem}
            onFocusItemSettled={onListFocusSettled}
            onUpdateList={onUpdateList}
            onUpdateItem={onUpdateListItem}
          />
        ) : (
          <>
            <SignalHubWorkflowTemplates
              actions={actions}
              templates={workflowTemplates}
              onQueueTemplate={onQueueWorkflowTemplate}
            />
            <SignalHubHuddleNotesView
              activeListCount={activeLists.length}
              notes={huddleNotes}
              onCreateNote={onCreateHuddleNote}
              onGenerateListItems={onGenerateHuddleListItems}
              onGenerateOpportunityDraft={onGenerateHuddleOpportunityDraft}
            />
            <div className="message-stream im-stream">
              {workspace.messages.map((message) => {
                const isSignalLinked = signalLinkedChannelMessageIds.has(message.id);
                const linkedListIds = listIdsByMessageId.get(message.id) ?? new Set<string>();
                const isMessageInAllLists =
                  activeLists.length > 0 && activeLists.every((list) => linkedListIds.has(list.id));

                return (
                  <ChannelMessageBubble
                    isExperimentItemCreated={isMessageInAllLists}
                    isMarkedForLater={message.laterByUserIds?.includes(currentActorId) ?? false}
                    isSaved={message.savedByUserIds?.includes(currentActorId) ?? false}
                    isSignalMarked={isSignalLinked}
                    message={message}
                    mentionedMembers={(message.mentionedUserIds ?? [])
                      .map((memberId) => channelMembersById.get(memberId))
                      .filter((member): member is ChannelMember => Boolean(member))}
                    key={message.id}
                    onCreateDiscussion={() => onCreateDiscussion(message)}
                    onCreateCanvasBlock={
                      activeCanvases.length > 0 ? () => setDocumentInsertionMessageId(message.id) : undefined
                    }
                    onCreateExperimentListItem={
                      activeLists.length > 0 ? () => setListInsertionMessageId(message.id) : undefined
                    }
                    onCreateThread={() => handleOpenThread(message)}
                    onMarkSignal={() => onMarkMessageAsSignal(message)}
                    onOpenSummary={() => setActiveSmartLink('summary')}
                    onPin={() => onPinMessage(message)}
                    onReply={() => setReplyToMessageId(message.id)}
                    onToggleLater={() => onToggleMessageLater(message)}
                    onToggleReaction={(reactionKey) => onToggleMessageReaction(message, reactionKey)}
                    onToggleSaved={() => onToggleMessageSaved(message)}
                  />
                );
              })}
            </div>

            {documentInsertionMessage && (
              <div className="slack-list-confirmation-layer">
                <div
                  aria-label={`选择文档：${documentInsertionMessage.content}`}
                  aria-modal="true"
                  className="slack-list-confirmation-dialog channel-list-picker-dialog"
                  role="dialog"
                >
                  <h4>写入哪个文档？</h4>
                  <p>选择一个当前频道内的文档，新内容块会带上这条消息的来源引用。</p>
                  <div className="channel-list-picker-options">
                    {activeCanvases.map((canvas) => {
                      const existingCanvasIds = canvasIdsByMessageId.get(documentInsertionMessage.id) ?? new Set<string>();
                      const alreadyAdded = existingCanvasIds.has(canvas.id);
                      const canvasBlockCount = workspace.canvasBlocks.filter((block) => block.canvasId === canvas.id).length;
                      const canvasTitle = formatChannelDocumentTitle(canvas.title);

                      return (
                        <button
                          aria-label={alreadyAdded ? `已写入 ${canvasTitle}` : `写入 ${canvasTitle}`}
                          disabled={alreadyAdded}
                          key={canvas.id}
                          onClick={() => {
                            onCreateCanvasBlockFromMessage(documentInsertionMessage, canvas.id);
                            setDocumentInsertionMessageId(undefined);
                          }}
                          type="button"
                        >
                          <span>{alreadyAdded ? `已写入 ${canvasTitle}` : `写入 ${canvasTitle}`}</span>
                          <small>{canvasBlockCount} 块</small>
                        </button>
                      );
                    })}
                  </div>
                  <div className="slack-list-confirmation-actions">
                    <button
                      className="ghost-action compact-action"
                      onClick={() => setDocumentInsertionMessageId(undefined)}
                      type="button"
                    >
                      取消
                    </button>
                  </div>
                </div>
              </div>
            )}

            {listInsertionMessage && (
              <div className="slack-list-confirmation-layer">
                <div
                  aria-label={`选择 List：${listInsertionMessage.content}`}
                  aria-modal="true"
                  className="slack-list-confirmation-dialog channel-list-picker-dialog"
                  role="dialog"
                >
                  <h4>添加到哪个 List？</h4>
                  <p>选择一个当前频道内的 List，新条目会带上这条消息的来源引用。</p>
                  <div className="channel-list-picker-options">
                    {activeLists.map((list) => {
                      const existingListIds = listIdsByMessageId.get(listInsertionMessage.id) ?? new Set<string>();
                      const alreadyAdded = existingListIds.has(list.id);
                      const listItemCount = workspace.listItems.filter((item) => item.listId === list.id).length;
                      const listTitle = list.title.trim() || '未命名表格';

                      return (
                        <button
                          aria-label={alreadyAdded ? `已加入 ${listTitle}` : `加入 ${listTitle}`}
                          disabled={alreadyAdded}
                          key={list.id}
                          onClick={() => {
                            onCreateExperimentListItem(listInsertionMessage, list.id);
                            setListInsertionMessageId(undefined);
                          }}
                          type="button"
                        >
                          <span>{alreadyAdded ? `已加入 ${listTitle}` : `加入 ${listTitle}`}</span>
                          <small>{listItemCount} 项</small>
                        </button>
                      );
                    })}
                  </div>
                  <div className="slack-list-confirmation-actions">
                    <button
                      className="ghost-action compact-action"
                      onClick={() => setListInsertionMessageId(undefined)}
                      type="button"
                    >
                      取消
                    </button>
                  </div>
                </div>
              </div>
            )}

            <ChannelThreadDrawer
              canSendReply={canSendThreadReply}
              replies={activeThreadReplies}
              replyDraft={threadReplyDraft}
              rootMessage={activeThreadRootMessage}
              thread={activeThread}
              onClose={() => setActiveThreadRootMessageId(undefined)}
              onReplyDraftChange={setThreadReplyDraft}
              onSubmit={handleThreadReplySubmit}
            />

            <section className="channel-discussion-panel" aria-label="频道讨论">
              <div className="channel-panel-heading">
                <MessageSquareText size={16} aria-hidden="true" />
                <h3>频道讨论</h3>
              </div>
              {workspace.discussions.length === 0 ? (
                <p className="empty-note">暂无由消息沉淀出的讨论。</p>
              ) : (
                <div className="channel-discussion-list">
                  {workspace.discussions.map((discussion) => {
                    const isCanvasBlockCreated = canvasBlockDiscussionIds.has(discussion.id);

                    return (
                      <article className="channel-discussion-item" key={discussion.id}>
                        <div>
                          <h4>{discussion.title}</h4>
                          <p>{discussion.topic}</p>
                        </div>
                        <div className="channel-discussion-actions">
                          <Badge tone={discussion.status === 'open' ? 'accent' : 'neutral'}>{discussion.status}</Badge>
                          <button
                            className="ghost-action"
                            disabled={isCanvasBlockCreated}
                            onClick={() => onCreateCanvasBlockFromDiscussion(discussion)}
                            type="button"
                          >
                            {isCanvasBlockCreated ? '已写入文档' : '写入文档'}
                            <FileText size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <form
              className="composer"
              onSubmit={(event) => {
                event.preventDefault();
                handleSubmit();
              }}
            >
              {replyToMessage && (
                <div className="composer-reply-preview" role="note" aria-label="当前引用消息">
                  <div>
                    <strong>正在引用 {replyToMessage.authorName}</strong>
                    <span>{replyToMessage.content}</span>
                  </div>
                  <button
                    aria-label="取消引用"
                    className="icon-button composer-reply-dismiss"
                    onClick={() => setReplyToMessageId(undefined)}
                    type="button"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
              {isSharedPostPanelOpen && (
                <div className="composer-share-panel" role="group" aria-label="分享帖子">
                  <label>
                    <span>帖子标题</span>
                    <input
                      aria-label="帖子标题"
                      onChange={(event) => setSharedPostTitle(event.target.value)}
                      placeholder="例如：预算审批场景案例"
                      value={sharedPostTitle}
                    />
                  </label>
                  <label>
                    <span>帖子链接</span>
                    <input
                      aria-label="帖子链接"
                      onChange={(event) => setSharedPostUrl(event.target.value)}
                      placeholder="https://..."
                      value={sharedPostUrl}
                    />
                  </label>
                </div>
              )}
              <textarea
                aria-label="频道消息输入"
                className="composer-input"
                onChange={(event) => setDraftMessage(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder="输入观点、证据、链接或 @AI 请求协助"
                rows={2}
                value={draftMessage}
              />
              {commandPreview && (
                <div className="composer-command-preview" role="status" aria-label="频道命令预览">
                  <div className="composer-command-preview-main">
                    <span>{commandPreview.slash}</span>
                    <strong>{commandPreview.label}</strong>
                    <em>{commandPreview.payload || '等待输入内容'}</em>
                  </div>
                  <p>{commandPreview.summary}</p>
                  <div className="composer-command-preview-meta">
                    <span>{commandPreview.target}</span>
                    <span>{commandPreview.riskLevel}</span>
                  </div>
                </div>
              )}
              <div className="composer-tools">
                <span>{draftMessage.includes('@AI') ? 'AI 将介入，并打开每日洞察' : '输入 @AI 可请专家同事介入'}</span>
                <button
                  className={isSharedPostPanelOpen ? 'ghost-action active' : 'ghost-action'}
                  onClick={() => setIsSharedPostPanelOpen((isOpen) => !isOpen)}
                  type="button"
                >
                  分享帖子
                  <FileText size={15} aria-hidden="true" />
                </button>
                <button className="primary-action" disabled={!canSend} type="submit">
                  {commandPreview ? '执行命令' : '发送'}
                  <Send size={15} aria-hidden="true" />
                </button>
              </div>
            </form>
          </>
        )}
      </div>

      {!isToolFullscreenTab && (
      <aside className="channel-context" aria-label="频道上下文">
        {activeTab === 'discussion' && (
          <ChannelDiscussionGroupCards
            activeGroup={activeDiscussionGroup}
            activeGroupId={activeDiscussionGroupId}
            aiRoleKeys={discussionGroupAiRoleKeys}
            groups={channelDiscussionGroups}
            isAiPickerOpen={isDiscussionGroupAiPickerOpen}
            onAddAiRole={handleAddDiscussionGroupAiRole}
            onGroupChange={setActiveDiscussionGroupId}
            onToggleAiPicker={() => setIsDiscussionGroupAiPickerOpen((current) => !current)}
          />
        )}
        {activeTab === 'discussion' && (
          <ChannelParticipantsCard
            channelAiMode={workspace.channel.aiMode}
            governancePolicy={governancePolicy}
            participants={workspace.participants}
            onDecideInvitation={onDecideInvitation}
            onRemoveMember={onRemoveMember}
            onUpdateMemberRole={onUpdateMemberRole}
          />
        )}

        <ChannelPinnedItemsCard pinnedItems={workspace.pinnedItems} />

        <section className="channel-card">
          <ChannelSmartPanel
            activeTab={activeTab}
            activeSmartLink={activeSmartLink}
            actions={actions}
            dailyInsight={dailyInsight}
            diffs={relatedDiffs}
            externalScannerJobs={externalScannerJobs}
            externalSources={externalSources}
            governancePolicy={governancePolicy}
            ideaCandidate={ideaCandidate}
            ideaCandidateFeedbackCounts={ideaCandidateFeedbackCounts}
            knowledgeCandidates={knowledgeCandidates}
            knowledgePacket={knowledgePacket}
            learningReview={learningReview}
            onCreateExternalSource={onCreateExternalSource}
            onCreateDailyDiff={onCreateDailyDiff}
            onQueueExternalScanJob={onQueueExternalScanJob}
            onPromoteApprovedActionToIdea={onPromoteApprovedActionToIdea}
            onPromoteDailyDiffAction={onPromoteDailyDiffAction}
            onReviewIdeaCandidate={onReviewIdeaCandidate}
            onReviewKnowledgePacket={onReviewKnowledgePacket}
            onRecordIdeaCandidateFeedback={onRecordIdeaCandidateFeedback}
            summary={summary}
            topics={relatedTopics}
            workspace={workspace}
          />
        </section>
      </aside>
      )}
      </div>
    </section>
  );
}
