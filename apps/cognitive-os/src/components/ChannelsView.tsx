import {
  useCallback,
  useEffect,
  lazy,
  useLayoutEffect,
  useMemo,
  useRef,
  Suspense,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react';
import {
  ArrowLeft,
  AtSign,
  Bell,
  Bold,
  CalendarClock,
  CheckSquare2,
  ChevronDown,
  Code2,
  ExternalLink,
  FileText,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Italic,
  Link,
  List,
  ListOrdered,
  Menu,
  Mic,
  Moon,
  MessageSquareText,
  Paperclip,
  PenLine,
  Plus,
  Quote,
  Search,
  Send,
  SlidersHorizontal,
  Smile,
  Sun,
  Table2,
  Trash2,
  Underline,
  Upload,
  Video,
  Workflow,
  X,
  type LucideIcon,
} from 'lucide-react';

import {
  ChannelDiscussionGroupCards,
  type ChannelDiscussionGroup,
  type ChannelDiscussionGroupMessage,
} from './ChannelDiscussionGroupCards';
import { ChannelContextPanel } from './ChannelContextPanel';
import {
  ChannelHeaderPanel,
  type ChannelAiRoleRequest,
  type ChannelInviteRequest,
} from './ChannelHeaderPanel';
import { ChannelMessageBubble, type ChannelMessageAgentHubShortcutResult } from './ChannelMessageBubble';
import type {
  ChannelMessageHumanInputSubmission,
  ChannelMessageHumanInputSubmissionResult,
} from './ChannelMessageHumanInputActions';
import type { AgentOutputEvaluationPayload } from './AgentOutputCard';
import { ChannelParticipantsCard } from './ChannelParticipantsCard';
import { ChannelPinnedItemsCard } from './ChannelPinnedItemsCard';
import { ChannelThreadDrawer, type ChannelThreadRelatedArtifact } from './ChannelThreadDrawer';
import { ChannelGovernancePanel } from './ChannelGovernancePanel';
import { ChannelWorkbenchOverview } from './ChannelWorkbenchOverview';
import { ChannelWorkspaceTabs } from './ChannelWorkspaceTabs';
import { ProjectChannelCalendar } from './ProjectChannelCalendar';
import {
  DocmostChannelDocumentSurface,
  isDocmostDocsEnabled,
} from './DocmostChannelDocumentSurface';
import {
  ChannelCanvasSurface,
  ChannelListsSurface,
  type ChannelCanvasActionPacketDecisionPayload,
  type ChannelCanvasActionPacketDownstreamInput,
  type ChannelCanvasActionPacketDownstreamResult,
  type ChannelCanvasAgentDraftAppliedPayload,
  type ChannelCanvasBlockPatch,
  type ChannelCanvasExportedPayload,
  type ChannelCanvasPatch,
  type ChannelListCreateOptions,
  type ChannelListItemPatch,
  type ChannelListPatch,
  type ProjectBrdCanvasSubmissionRequest,
  type ProjectBrdCanvasSubmissionResult,
} from './ChannelWorkArtifacts';
import { ChannelSmartPanel } from './ChannelInsightPanels';
import type {
  ProjectInitiationReviewDiscussionSignal,
  ProjectEffectRecapFollowUpDraft,
  ProjectKnowledgeProposalFollowUpDraft,
  ProjectKnowledgeProposalDraft,
  ProjectKnowledgeReturnFollowUpDraft,
  ProjectLearningArchiveDraft,
  ProjectLearningArchiveFollowUpDraft,
  ProjectOntoCoreReturnRequestDraft,
  ProjectPriorityAnnouncementDraft,
  ProjectTrackingSyncDraft,
  ProjectRetrospectiveNoteDraft,
} from './ProjectPriorityWorkbench';
import {
  buildProjectBrdDocumentFromCanvas,
  buildProjectInitiationReviewDiscussionDraft,
  buildProjectInitiationReviewPoll,
  buildProjectInitiationReviewReplyDraft,
  createProjectInitiationSnapshot,
  findProjectInitiationReviewMessage,
  fixedProjectBrdSections,
  getProjectInitiationReviewSourceRefs,
  type ProjectBrdSectionKey,
  type ProjectInitiationSnapshot,
  type ProjectType,
} from '../domain/projectChannelGovernance';
import { Badge } from './commonUi';
import { SlackComposerAddMenuPanel, type SlackComposerAddMenuAction } from './SlackComposerAddMenuPanel';
import { SlackClipRecorderPanel, type SlackClipScreenSource } from './SlackClipRecorderPanel';
import { SlackChannelNotificationMenu } from './SlackChannelNotificationMenu';
import {
  SlackSendLaterPanel,
  type SlackScheduledComposerDraft,
  type SlackSendLaterScheduleRequest,
} from './SlackSendLaterPanel';
import {
  escapeChannelMessageRichText,
  formatChannelMessageRichTextBody,
  sanitizeChannelMessageRichTextHtml,
  stripChannelMessageHtmlToText,
} from './channelMessageRichTextModel';

import {
  buildChannelMessageBlockLinkPreviews,
  type ChannelMessageBlockLinkPreview,
} from './channelMessageArtifactPreviewModel';
import { formatChannelDocumentTitle, type ChannelCanvasRoleAgentKey } from './channelWorkArtifactModel';
import { buildChannelWorkbenchModel } from './channelWorkbenchModel';
import {
  buildChannelDailyInsight,
  type IdeaCandidateFeedbackCounts,
  type IdeaCandidateFeedbackKind,
} from '../domain/channelInsights';
import {
  selectRetrospectiveLearningSignals,
  type ProjectKnowledgeReturnPayload,
} from '../domain/projectKnowledgeReturn';
import { buildChannelDocumentAgentBusinessContext } from '../domain/documentAgentBusinessContextSignals';
import {
  persistProjectManagementDarkPreference,
  readProjectManagementDarkPreference,
} from '../domain/projectManagementDarkThemePreference';
import { buildChannelMessageSingleSelectPoll } from '../domain/channelMessages';
import { buildChannelThreadSummary } from '../domain/channelThreads';
import type { ChannelInvitationDecision } from '../domain/channelParticipants';
import type { ChannelCanvasDocumentWidthKey } from '../domain/channelCanvasDocumentWidthModel';
import { isProjectBrdCanvas, type ChannelCanvasTemplateId } from '../domain/channelCanvasTemplates';
import { getChannelNavigationLabel } from '../domain/channelNavigation';
import {
  createDemoProjectPriorityItems,
  type ProjectManagementScenarioKey,
  type ProjectPriorityModelId,
  type RankedProjectPriorityItem,
} from '../domain/projectPriority';
import { projectChannelIdByTitle } from '../domain/projectPriorityDisplayModel';
import { resolveProjectDashboardModel } from '../domain/projectDashboardFixture';
import { resolveProjectDashboardEditPermissionFromPolicy } from '../domain/projectDashboardPermission';
import { buildProjectDashboardSaveAuditEvent } from '../domain/projectDashboardAudit';
import { getAllProjectDashboardOverrides } from '../domain/projectDashboardStore';
import { cognitiveOsApi, cognitiveOsApiMode } from '../app/appRuntime';
import { useRealtimeTypingUsers, formatTypingIndicator } from '../app/useRealtimeTyping';
import { notifyRealtimeTyping } from '../domain/realtimeTypingSender';
import { selectThreadReadByUserIds } from '../domain/realtimeReadReceipts';
import { askDocumentAgent } from '../domain/docAgentClient';
import { ProjectDashboard } from './project-management/ProjectDashboard';
import {
  channelRightPanelEntries,
  isChannelToolTab,
  type ChannelLifecycleStageKey,
  type ChannelNotificationLevel,
  type ChannelToolDraftKey,
  type ChannelWorkspaceTabKey,
} from '../domain/workspaceNavigation';
import type { AppOfflineSyncState } from '../domain/appOfflineSyncModel';
import type { CognitiveOsBackendCommandApi, CognitiveOsOntoCoreResolveResult } from '../domain/backendApi';
import { buildChannelWorkflowCommandPreview, type ChannelWorkflowCommandPreview } from '../domain/channelWorkflowCommands';
import type { WorkflowTemplateDefinition, WorkflowTemplateId } from '../domain/workflowCommands';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import type {
  ActionItem,
  Channel,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelGovernancePolicy,
  ChannelIdeaCandidate,
  ChannelKnowledgePacket,
  ChannelList,
  ChannelListItem,
  ChannelMember,
  ChannelMessage,
  ChannelMessageAttachmentInput,
  ChannelMessagePoll,
  ChannelSmartLinkKey,
  ChannelSummarySnapshot,
  ChannelThread,
  ChannelWorkflowDraft,
  ChannelWorkflowRun,
  ChannelWorkspace,
  AuditEvent,
  ContextSignalProjection,
  ContextSnapshotProjection,
  ExternalInformationScanDigest,
  ExternalInformationSource,
  ExternalScannerJob,
  IdeaRecord,
  KnowledgeCandidate,
  LearningLoopReview,
  ManagedAgentDefinition,
  Opportunity,
  Signal,
} from '../domain/types';

const ProjectPriorityWorkbench = lazy(() =>
  import('./ProjectPriorityWorkbench').then((module) => ({ default: module.ProjectPriorityWorkbench })),
);

const fileToChannelMessageAttachmentInput = (file: File, index: number): ChannelMessageAttachmentInput => {
  const mimeType = file.type || 'application/octet-stream';

  return {
    id: `attachment-draft-${file.name.replace(/[^a-zA-Z0-9_-]/g, '-')}-${file.lastModified || index}`,
    name: file.name,
    mimeType,
    size: file.size,
    kind: mimeType.startsWith('image/') ? 'image' : 'file',
    url: `data:${mimeType};filename=${encodeURIComponent(file.name)}`,
  };
};

const fileToDataUrl = (file: File, index: number) =>
  new Promise<string>((resolve) => {
    if (typeof FileReader === 'undefined') {
      resolve(`data:${file.type || 'application/octet-stream'};filename=${encodeURIComponent(file.name || `file-${index}`)}`);
      return;
    }

    const reader = new FileReader();
    reader.addEventListener('load', () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    });
    reader.addEventListener('error', () => {
      resolve(`data:${file.type || 'application/octet-stream'};filename=${encodeURIComponent(file.name || `file-${index}`)}`);
    });
    reader.readAsDataURL(file);
  });

const defaultChannelFolders: ChannelFolderRecord[] = [
  {
    detail: '频道文档、Lists 与长期资料',
    id: 'folder-channel-documents',
    title: '频道资料',
  },
  {
    detail: '上传文件与外部链接',
    id: 'folder-channel-links',
    title: '文件与链接',
  },
];

let channelUiSequence = 0;

const createChannelUiId = (prefix: string) => {
  channelUiSequence += 1;
  return `${prefix}-${channelUiSequence.toString(36)}`;
};

const inferProjectTypeFromChannel = (channel: Channel): ProjectType => {
  const text = `${channel.name} ${channel.summary}`.toLowerCase();

  if (/合规|法规|审计|风控/.test(text)) {
    return 'compliance';
  }

  if (/动效|ue|体验|用户/.test(text)) {
    return 'user_experience';
  }

  if (/dcn|基建|架构|平台|稳定性/.test(text)) {
    return 'infrastructure';
  }

  if (/数据|指标|分析/.test(text)) {
    return 'data';
  }

  if (/ai|自动化|agent/.test(text)) {
    return 'ai_automation';
  }

  if (/门店|运营|销售/.test(text)) {
    return 'operations';
  }

  if (/加盟|经销|c2c|伙伴|客户/.test(text)) {
    return 'partner_customer';
  }

  return 'scale_growth';
};

const getProjectBrdSectionContent = (
  brd: ReturnType<typeof buildProjectBrdDocumentFromCanvas>,
  sectionKey: ProjectBrdSectionKey,
) => brd.sections.find((section) => section.key === sectionKey)?.content.trim() ?? '';

const extractProjectInitiationMilestones = (content: string) =>
  content
    .split(/\n|；|;/)
    .map((item) => item.replace(/^[-\d.\s、]+/, '').trim())
    .filter(Boolean)
    .slice(0, 5);

const formatSlackDirectoryFileSize = (size: number) => {
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / 1024 / 1024).toFixed(1)} MB`;
};

type ComposerShortcutId = 'canvas' | 'list' | 'workflow' | 'remind' | 'poll';

const composerShortcutOptions: Array<{
  description: string;
  draft: string;
  icon: LucideIcon;
  id: ComposerShortcutId;
  label: string;
}> = [
  {
    description: '在频道里插入一个新的画板预览',
    draft: '创建画板：',
    icon: PenLine,
    id: 'canvas',
    label: '创建画板',
  },
  {
    description: '把待办或表格列表发送到频道',
    draft: '创建列表：',
    icon: Table2,
    id: 'list',
    label: '创建列表',
  },
  {
    description: '选择一个工作流程并发送入口',
    draft: '/research ',
    icon: Workflow,
    id: 'workflow',
    label: '运行工作流程',
  },
  {
    description: '设置一个频道提醒',
    draft: '提醒我：',
    icon: CalendarClock,
    id: 'remind',
    label: '提醒',
  },
  {
    description: '创建一个快速投票',
    draft: '创建投票：',
    icon: CheckSquare2,
    id: 'poll',
    label: '投票',
  },
];

const getComposerShortcutQuery = (value: string) =>
  value.trimStart().replace(/^[、/]+/, '').trim().toLowerCase();

type ComposerFormatId =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'link'
  | 'ordered'
  | 'list'
  | 'quote'
  | 'code';

type ComposerToolPanel = 'emoji' | 'mention' | 'video' | 'audio' | 'shortcut' | 'send-later' | 'add' | null;

type SlackDetailTabKey = 'about' | 'members' | 'tabs' | 'integrations' | 'settings';

type SlackFileDirectoryKind = 'attachment' | 'shared_post' | 'document' | 'list';

type SlackFilesPanelMode = 'filters' | 'detail' | null;

type ChannelSidePanelMode = 'overview' | 'groups' | 'people' | 'pins' | 'context';

type SlackFileDirectoryItem = {
  actionLabel: string;
  detail: string;
  folderId?: string;
  id: string;
  kind: SlackFileDirectoryKind;
  owner?: string;
  sourceLabel: string;
  sourceUrl?: string;
  targetId?: string;
  title: string;
  updatedAt?: string;
};

type ChannelFolderRecord = {
  detail: string;
  id: string;
  title: string;
};

const slackFileDirectoryKindLabels: Record<SlackFileDirectoryKind | 'all', string> = {
  all: '全部',
  attachment: '附件',
  shared_post: '链接',
  document: '文档',
  list: 'Lists',
};

const slackDetailTabs: Array<{ icon: LucideIcon; id: SlackDetailTabKey; label: string }> = [
  { icon: FileText, id: 'about', label: '关于' },
  { icon: AtSign, id: 'members', label: '成员' },
  { icon: Table2, id: 'tabs', label: '标签页' },
  { icon: Workflow, id: 'integrations', label: '集成' },
  { icon: SlidersHorizontal, id: 'settings', label: '设置' },
];

const discussionSidePanelModes: ChannelSidePanelMode[] = ['groups', 'overview', 'people', 'pins', 'context'];
const nonDiscussionSidePanelModes: ChannelSidePanelMode[] = ['overview', 'pins', 'context'];

const channelSidePanelModeLabels: Record<ChannelSidePanelMode, string> = {
  context: '上下文',
  groups: '讨论群',
  overview: '概览',
  people: '成员',
  pins: '置顶',
};

const composerFormatOptions: Array<{
  icon: LucideIcon;
  id: ComposerFormatId;
  label: string;
}> = [
  { icon: Bold, id: 'bold', label: '加粗' },
  { icon: Italic, id: 'italic', label: '斜体' },
  { icon: Underline, id: 'underline', label: '下划线' },
  { icon: Link, id: 'link', label: '链接' },
  { icon: ListOrdered, id: 'ordered', label: '编号列表' },
  { icon: List, id: 'list', label: '项目列表' },
  { icon: Quote, id: 'quote', label: '引用' },
  { icon: Code2, id: 'code', label: '代码' },
];

const composerEmojiOptions = ['👍', '✅', '👀', '🙌', '🎉', '📌', '🔥', '💡', '🙏', '🚀', '📝', '⏱️', '🙂', '👏', '❤️', '❓'];

const normalizeComposerLinkUrl = (value: string) => {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return '';
  }

  if (/^(https?:\/\/|mailto:)/i.test(trimmedValue)) {
    return trimmedValue;
  }

  return `https://${trimmedValue}`;
};

const screenShareSources: SlackClipScreenSource[] = [
  {
    description: '分享一个浏览器标签页，可选择标签页音频',
    id: 'tab',
    label: 'Chrome 标签页',
  },
  {
    description: '只共享当前业务窗口',
    id: 'window',
    label: '窗口',
  },
  {
    description: '共享所有可见内容，可选择系统音频',
    id: 'screen',
    label: '整个屏幕',
  },
];

const focusComposerInputEnd = (composerInput: HTMLDivElement | null) => {
  if (!composerInput || typeof document === 'undefined' || typeof window === 'undefined') {
    return;
  }

  composerInput.focus();
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(composerInput);
  range.collapse(false);
  selection?.removeAllRanges();
  selection?.addRange(range);
};

const hasAgentHubExecutionSourceRef = (message?: Pick<ChannelMessage, 'sourceRefs'>) =>
  Boolean(
    message?.sourceRefs?.some(
      (sourceRef) => sourceRef.startsWith('agenthub:execution:') || sourceRef.startsWith('agenthub-execution:'),
    ),
  );

const extractComposerShortcutPayload = (
  draftMessage: string,
  shortcut: Pick<(typeof composerShortcutOptions)[number], 'draft' | 'id'>,
) => {
  const trimmedDraft = draftMessage.trim();

  if (trimmedDraft.startsWith(shortcut.draft)) {
    return trimmedDraft.slice(shortcut.draft.length).trim();
  }

  if (shortcut.id === 'workflow') {
    return trimmedDraft.replace(/^\/research\s*/i, '').trim();
  }

  const chineseDelimiterIndex = trimmedDraft.indexOf('：');
  const englishDelimiterIndex = trimmedDraft.indexOf(':');
  const delimiterIndex =
    chineseDelimiterIndex >= 0 && englishDelimiterIndex >= 0
      ? Math.min(chineseDelimiterIndex, englishDelimiterIndex)
      : Math.max(chineseDelimiterIndex, englishDelimiterIndex);

  if (delimiterIndex >= 0) {
    return trimmedDraft.slice(delimiterIndex + 1).trim();
  }

  return trimmedDraft;
};

export interface ChannelComposerDraftRequest {
  body: string;
  channelId: string;
  id: string;
  sourceLabel?: string;
  sourceRefs?: string[];
}

export function ChannelsView({
  activeLifecycleStage,
  activeTab,
  activeSmartLink,
  activeToolDraft,
  allChannelMessages = [],
  actions,
  documentAgentApi,
  documentOfflineSync,
  externalScanDigest,
  externalScannerJobs,
  externalSources,
  governancePolicy,
  ideaCandidate,
  ideaCandidateFeedbackCounts,
  knowledgeCandidates,
  knowledgePacket,
  learningReview,
  managedAgents,
  signalLinkedChannelThreadSummaries,
  signalLinkedChannelMessageIds,
  channelNotificationKeywords = [],
  channelNotificationLevel = 'all',
  channelMemberDirectory = [],
  currentActorId,
  contextSignals,
  contextSnapshots,
  documentCanvasWidth,
  onToggleDocumentCanvasWidth,
  setActiveSmartLink,
  summary,
  workspace,
  onAddAiRole,
  onCreateBrdSectionBlockFromMessage,
  onCreateCanvasBlockFromDiscussion,
  onCreateCanvasBlockFromMessage,
  onCreateCanvasBlockFromThread,
  onCreateCanvas,
  onCreateCanvasBlock,
  onCreateCanvasFromTemplate,
  onCreateDailyDiff,
  onCreateDiscussion,
  onCreateExperimentListItem,
  onCreateExperimentListItemFromThread,
  onCreateExternalSource,
  onCreateHuddleNote,
  onCreateList,
  onCreateListItem,
  onCopyCanvas,
  onDeleteCanvas,
  onDeleteCanvasBlock,
  onDeleteListItem,
  onDeleteMessage,
  onCreateThread,
  onDecideInvitation,
  onEditMessage,
  onEvaluateAgentOutput,
  onExecuteWorkflowCommand,
  onInviteMember,
  onMarkMessageAsSignal,
  onMarkThreadAsSignal,
  onOpenCanvasArtifact,
  onOpenListItemArtifact,
  onPinMessage,
  onExecuteCanvasActionPacketDownstream,
  onRecordCanvasActionPacketDecision,
  onRecordCanvasAgentDraftApplied,
  onRecordCanvasExported,
  onRecordCanvasRecent,
  onResolveOntoCoreRefs,
  onToggleCanvasDefault,
  onToggleCanvasFavorite,
  onToggleCanvasPin,
  onQueueExternalScanJob,
  onRecommendAgent,
  onReadThread,
  onToggleThreadFollow,
  onPromoteApprovedActionToIdea,
  onPromoteDailyDiffAction,
  onQueueWorkflowTemplate,
  onProjectPriorityModelChange,
  onProjectManagementScenarioChange,
  onProjectManagementSelectedProjectIdChange,
  onEnsureProjectRequirementList,
  onUpsertProjectInitiationSnapshot,
  onRemoveMember,
  onCloseToolDraft,
  onOpenWorkflowDraft,
  onOpenToolDraft,
  onOpenProjectChannel,
  onOpenProjectManagementPriority,
  onAppendAuditEvent,
  onCreateProjectRetrospectiveDocument,
  onPersistProjectKnowledgeReturn,
  onSelectTab,
  onReviewIdeaCandidate,
  onReviewKnowledgePacket,
  onRecordIdeaCandidateFeedback,
  onSendMessage,
  onSubmitAgentHubHumanInput,
  onTriggerAgentHubMessageShortcut,
  onSuggestAgentImprovement,
  onToggleMessageReaction,
  onUpdateCanvas,
  onUpdateCanvasBlock,
  onUpdateList,
  onUpdateListItem,
  onToggleMessageLater,
  onVoteMessagePoll,
  onCastInitiationReviewVote,
  onToggleMessageSaved,
  onUpdateChannelNotificationPreference,
  onUpdateMemberRole,
  pendingCanvasFocusBlockId,
  pendingCanvasFocusCanvasId,
  pendingListFocusListId,
  pendingListFocusItemId,
  pendingThreadRootMessageId,
  onCanvasFocusSettled,
  onCanvasBlockFocusSettled,
  onListFocusListSettled,
  onListFocusSettled,
  onThreadFocusSettled,
  pendingComposerDraft,
  onComposerDraftSettled,
  projectChannelListItems = [],
  projectChannelLists = [],
  projectInitiationSnapshots,
  projectManagementScenario = 'overview',
  projectManagementSelectedProjectId,
  projectPriorityModelId,
  projectPriorityRankedItems,
  strategyLiveOpportunities = [],
  strategyLiveIdeas = [],
  workflowDrafts = [],
  workflowOutboxItems = [],
  workflowRuns = [],
  workflowTemplates,
  showTabbar = true,
}: {
  activeLifecycleStage: ChannelLifecycleStageKey;
  activeTab: ChannelWorkspaceTabKey;
  activeSmartLink: ChannelSmartLinkKey;
  activeToolDraft?: ChannelToolDraftKey;
  allChannelMessages?: ChannelMessage[];
  actions: ActionItem[];
  documentAgentApi?: Pick<CognitiveOsBackendCommandApi, 'generateDocumentAgentDraft' | 'generateScenarioAdvice'>;
  /** 文档区离线提示条数据源；mock 模式缺省（本地快照即真相，不显示离线条）。 */
  documentOfflineSync?: {
    onRetrySync?: () => void;
    state: AppOfflineSyncState;
  };
  externalScanDigest: ExternalInformationScanDigest;
  externalScannerJobs: ExternalScannerJob[];
  externalSources: ExternalInformationSource[];
  governancePolicy: ChannelGovernancePolicy;
  ideaCandidate: ChannelIdeaCandidate;
  ideaCandidateFeedbackCounts: IdeaCandidateFeedbackCounts;
  knowledgeCandidates: KnowledgeCandidate[];
  knowledgePacket: ChannelKnowledgePacket;
  learningReview: LearningLoopReview;
  managedAgents: ManagedAgentDefinition[];
  signalLinkedChannelThreadSummaries: Array<{
    id: string;
    status: Signal['status'];
    threadId: string;
    title: string;
  }>;
  signalLinkedChannelMessageIds: Set<string>;
  channelNotificationKeywords?: string[];
  channelNotificationLevel?: ChannelNotificationLevel;
  channelMemberDirectory?: ChannelMember[];
  currentActorId: string;
  contextSignals: ContextSignalProjection[];
  contextSnapshots: ContextSnapshotProjection[];
  /** 文档编辑区内容列宽度偏好（标准 820 / 超宽 1120），随快照 uiState 持久化。 */
  documentCanvasWidth: ChannelCanvasDocumentWidthKey;
  /** 文档工具区「宽度」切换：标准 / 超宽两档循环。 */
  onToggleDocumentCanvasWidth: () => void;
  setActiveSmartLink: (smartLink: ChannelSmartLinkKey) => void;
  summary: ChannelSummarySnapshot;
  workspace: ChannelWorkspace;
  onAddAiRole: (input: ChannelAiRoleRequest) => string | undefined | Promise<string | undefined>;
  onCreateBrdSectionBlockFromMessage: (
    message: ChannelMessage,
    canvasId: string,
    sectionKey: ProjectBrdSectionKey,
  ) => void;
  onCreateCanvasBlockFromDiscussion: (discussion: ChannelDiscussion) => void;
  onCreateCanvasBlockFromMessage: (message: ChannelMessage, canvasId?: string) => void;
  onCreateCanvasBlockFromThread: (
    thread: ChannelThread,
    rootMessage: ChannelMessage,
    replies: ChannelMessage[],
    canvasId?: string,
  ) => void;
  onCreateCanvas: () => string | undefined;
  onCreateCanvasBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onCreateCanvasFromTemplate: (templateId: ChannelCanvasTemplateId) => string | undefined;
  onCreateDailyDiff: () => void;
  onCreateDiscussion: (message: ChannelMessage) => void;
  onCreateExperimentListItem: (message: ChannelMessage, listId?: string) => void;
  onCreateExperimentListItemFromThread: (
    thread: ChannelThread,
    rootMessage: ChannelMessage,
    replies: ChannelMessage[],
    listId?: string,
  ) => void;
  onCreateExternalSource: () => void;
  onCreateHuddleNote: () => string | undefined;
  onCreateList: (options?: ChannelListCreateOptions) => string | undefined;
  onCreateListItem: (listId: string, options?: { preserveActiveTab?: boolean }) => string | undefined;
  onCopyCanvas: (canvasId: string) => string | undefined;
  onDeleteCanvas: (canvasId: string) => void;
  onDeleteCanvasBlock: (blockId: string) => void;
  onDeleteListItem: (itemId: string) => void;
  onDeleteMessage: (message: ChannelMessage) => void;
  onCreateThread: (message: ChannelMessage) => void;
  onDecideInvitation: (
    memberId: string,
    decision: ChannelInvitationDecision,
  ) => string | undefined | Promise<string | undefined>;
  onEditMessage: (message: ChannelMessage, content: string) => void;
  onEvaluateAgentOutput: (message: ChannelMessage, payload: AgentOutputEvaluationPayload) => void;
  onExecuteWorkflowCommand: (
    preview: ChannelWorkflowCommandPreview,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
  ) => ChannelSmartLinkKey | undefined;
  onInviteMember: (input: ChannelInviteRequest) => string | undefined | Promise<string | undefined>;
  onMarkMessageAsSignal: (message: ChannelMessage) => void;
  onMarkThreadAsSignal: (thread: ChannelThread, rootMessage: ChannelMessage, replies: ChannelMessage[]) => void;
  onOpenCanvasArtifact: (canvasId: string) => void;
  onOpenListItemArtifact: (itemId: string) => void;
  onPinMessage: (message: ChannelMessage) => void;
  /** 行动包写入类下游意图动作执行器（handoff→connector job、propose→opportunity）；缺省时降级为意图占位回执。 */
  onExecuteCanvasActionPacketDownstream?: (
    input: ChannelCanvasActionPacketDownstreamInput,
  ) => ChannelCanvasActionPacketDownstreamResult | undefined;
  onRecordCanvasActionPacketDecision?: (payload: ChannelCanvasActionPacketDecisionPayload) => void;
  onRecordCanvasAgentDraftApplied?: (payload: ChannelCanvasAgentDraftAppliedPayload) => void;
  /** 文档导出（PDF/Word/Markdown/长图）后记录审计（缺省时仅下载不记审计）。 */
  onRecordCanvasExported?: (payload: ChannelCanvasExportedPayload) => void;
  onRecordCanvasRecent: (canvasId: string) => void;
  /** OntoCore 实体解析器（backend 模式注入）；缺省时文档 `ontocore:` 来源为纯角标不弹卡。 */
  onResolveOntoCoreRefs?: (rids: string[]) => Promise<CognitiveOsOntoCoreResolveResult>;
  onToggleCanvasDefault: (canvasId: string) => 'set' | 'unset' | undefined;
  onToggleCanvasFavorite: (canvasId: string) => 'added' | 'removed' | undefined;
  onToggleCanvasPin: (canvasId: string) => 'pinned' | 'unpinned' | undefined;
  onQueueExternalScanJob: (sourceId?: string) => void;
  onRecommendAgent: (message: ChannelMessage, agentId: string) => void;
  onReadThread: (threadId: string) => void;
  onToggleThreadFollow: (threadId: string) => void;
  onPromoteApprovedActionToIdea: (actionId: string) => void;
  onPromoteDailyDiffAction: (diffId: string) => void;
  onQueueWorkflowTemplate: (templateId: WorkflowTemplateId) => void;
  onProjectPriorityModelChange: (modelId: ProjectPriorityModelId) => void;
  onProjectManagementScenarioChange?: (scenario: ProjectManagementScenarioKey) => void;
  onProjectManagementSelectedProjectIdChange?: (projectId: string) => void;
  onEnsureProjectRequirementList?: (snapshot: ProjectInitiationSnapshot) => string | undefined;
  onUpsertProjectInitiationSnapshot?: (snapshot: ProjectInitiationSnapshot) => void;
  onRemoveMember: (memberId: string) => string | undefined | Promise<string | undefined>;
  onCloseToolDraft?: () => void;
  onOpenToolDraft?: (draft: ChannelToolDraftKey) => void;
  onOpenWorkflowDraft?: (workflowDraftId?: string) => void;
  onOpenProjectChannel?: (channelId: string, tab?: ChannelWorkspaceTabKey) => void;
  onOpenProjectManagementPriority?: () => void;
  onAppendAuditEvent?: (event: AuditEvent) => void;
  onCreateProjectRetrospectiveDocument?: (draft: ProjectRetrospectiveNoteDraft) => void;
  onPersistProjectKnowledgeReturn?: (payload: ProjectKnowledgeReturnPayload) => void;
  onSelectTab: (tab: ChannelWorkspaceTabKey) => void;
  onReviewIdeaCandidate: (decision: 'accept' | 'reject') => void;
  onReviewKnowledgePacket: (decision: 'approve' | 'reject') => void;
  onRecordIdeaCandidateFeedback: (reaction: IdeaCandidateFeedbackKind) => void;
  onSendMessage: (
    content: string,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
    attachments?: ChannelMessageAttachmentInput[],
    sourceRefs?: string[],
    poll?: ChannelMessagePoll,
  ) => ChannelSmartLinkKey | undefined;
  onSubmitAgentHubHumanInput?: (
    submission: ChannelMessageHumanInputSubmission,
  ) => Promise<ChannelMessageHumanInputSubmissionResult | void> | ChannelMessageHumanInputSubmissionResult | void;
  onTriggerAgentHubMessageShortcut?: (
    message: ChannelMessage,
    prompt?: string,
  ) => Promise<ChannelMessageAgentHubShortcutResult | void> | ChannelMessageAgentHubShortcutResult | void;
  onSuggestAgentImprovement: (message: ChannelMessage, payload: { outputId: string; summary: string }) => void;
  onToggleMessageReaction: (message: ChannelMessage, reactionKey: string) => void;
  onToggleMessageLater: (message: ChannelMessage) => void;
  onVoteMessagePoll: (message: ChannelMessage, optionId: string) => void;
  onCastInitiationReviewVote?: (snapshot: ProjectInitiationSnapshot, optionLabel: string) => void;
  onToggleMessageSaved: (message: ChannelMessage) => void;
  onUpdateChannelNotificationPreference?: (
    input: {
      notificationKeywords: string[];
      notificationLevel: ChannelNotificationLevel;
    },
  ) => Promise<string | undefined> | string | undefined;
  onUpdateCanvas: (canvasId: string, patch: ChannelCanvasPatch) => void;
  onUpdateCanvasBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  onUpdateList: (listId: string, patch: ChannelListPatch) => void;
  onUpdateListItem: (itemId: string, patch: ChannelListItemPatch) => void;
  onUpdateMemberRole: (
    memberId: string,
    role: string,
    aiMode?: Channel['aiMode'],
  ) => string | undefined | Promise<string | undefined>;
  pendingCanvasFocusBlockId?: string;
  pendingCanvasFocusCanvasId?: string;
  pendingListFocusListId?: string;
  pendingListFocusItemId?: string;
  pendingThreadRootMessageId?: string;
  pendingComposerDraft?: ChannelComposerDraftRequest;
  projectChannelListItems?: ChannelListItem[];
  projectChannelLists?: ChannelList[];
  projectInitiationSnapshots: ProjectInitiationSnapshot[];
  projectManagementScenario?: ProjectManagementScenarioKey;
  projectManagementSelectedProjectId?: string;
  projectPriorityModelId: ProjectPriorityModelId;
  /** 本频道项目优先级排名项（已排序）；回喂给文档 Agent 的优先级 / 证据信号来源。 */
  projectPriorityRankedItems?: RankedProjectPriorityItem[];
  /** App 快照实时机会（opportunityRows）；透传给工作台战略层，为空时回退 demo。 */
  strategyLiveOpportunities?: Opportunity[];
  /** App 快照实时想法（ideaRows）；透传给工作台战略层，为空时回退 demo。 */
  strategyLiveIdeas?: IdeaRecord[];
  workflowDrafts?: ChannelWorkflowDraft[];
  workflowOutboxItems?: WorkflowOutboxItem[];
  workflowRuns?: ChannelWorkflowRun[];
  workflowTemplates: WorkflowTemplateDefinition[];
  onCanvasBlockFocusSettled?: (blockId: string) => void;
  onCanvasFocusSettled?: (canvasId: string) => void;
  onComposerDraftSettled?: (draftId: string) => void;
  onListFocusListSettled?: (listId: string) => void;
  onListFocusSettled?: (itemId: string) => void;
  onThreadFocusSettled?: (rootMessageId: string) => void;
  showTabbar?: boolean;
}) {
  const getLinkedMessageIdFromHash = () => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const messageHashPrefix = '#message-';

    if (!window.location.hash.startsWith(messageHashPrefix)) {
      return undefined;
    }

    return window.location.hash.slice(messageHashPrefix.length);
  };
  const composerInputRef = useRef<HTMLDivElement | null>(null);
  const composerFormRef = useRef<HTMLFormElement | null>(null);
  const composerLinkRangeRef = useRef<Range | null>(null);
  const initialDraftMessage =
    pendingComposerDraft?.channelId === workspace.channel.id
      ? formatChannelMessageRichTextBody(pendingComposerDraft.body)
      : '';
  const initialDraftSourceRefs =
    pendingComposerDraft?.channelId === workspace.channel.id ? (pendingComposerDraft.sourceRefs ?? []) : [];
  const initialDraftSourceLabel =
    pendingComposerDraft?.channelId === workspace.channel.id ? pendingComposerDraft.sourceLabel : undefined;
  const [draftMessage, setDraftMessage] = useState(initialDraftMessage);
  const [draftPoll, setDraftPoll] = useState<ChannelMessagePoll | undefined>();
  const [draftSourceRefs, setDraftSourceRefs] = useState<string[]>(initialDraftSourceRefs);
  const [draftSourceLabel, setDraftSourceLabel] = useState(initialDraftSourceLabel);
  const [activeComposerToolPanel, setActiveComposerToolPanel] = useState<ComposerToolPanel>(null);
  const [composerPopoverLayout, setComposerPopoverLayout] = useState<{
    maxHeight: number;
    placement: 'above' | 'below';
  }>({
    maxHeight: 360,
    placement: 'above',
  });
  const [activeComposerFormats, setActiveComposerFormats] = useState<ComposerFormatId[]>([]);
  const [isComposerLinkDialogOpen, setIsComposerLinkDialogOpen] = useState(false);
  const [composerLinkUrl, setComposerLinkUrl] = useState('');
  const [composerLinkText, setComposerLinkText] = useState('');
  const [isComposerFormattingVisible, setIsComposerFormattingVisible] = useState(true);
  const [selectedComposerShortcutId, setSelectedComposerShortcutId] = useState<ComposerShortcutId | undefined>();
  const [selectedWorkflowShortcutTemplateId, setSelectedWorkflowShortcutTemplateId] = useState<
    WorkflowTemplateId | undefined
  >();
  const [isChannelSearchOpen, setIsChannelSearchOpen] = useState(false);
  const [channelSearchQuery, setChannelSearchQuery] = useState('');
  const [slackFilesOpenChannelId, setSlackFilesOpenChannelId] = useState<string | undefined>();
  const [slackFilesQuery, setSlackFilesQuery] = useState('');
  const [slackFilesKindFilter, setSlackFilesKindFilter] = useState<SlackFileDirectoryKind | 'all'>('all');
  const [slackFilesPanelMode, setSlackFilesPanelMode] = useState<SlackFilesPanelMode>(null);
  const [selectedSlackFileId, setSelectedSlackFileId] = useState<string | undefined>();
  const [selectedSlackFolderId, setSelectedSlackFolderId] = useState<string>('all');
  const [slackFilesStatus, setSlackFilesStatus] = useState('');
  const activeProjectManagementScenario = projectManagementScenario;
  const handleProjectManagementScenarioChange = onProjectManagementScenarioChange ?? (() => undefined);
  const activeProjectManagementSelectedProjectId = projectManagementSelectedProjectId;
  const handleProjectManagementSelectedProjectIdChange =
    onProjectManagementSelectedProjectIdChange ?? (() => undefined);
  const [isSlackFolderCreateOpen, setIsSlackFolderCreateOpen] = useState(false);
  const [slackFolderNameDraft, setSlackFolderNameDraft] = useState('项目资料');
  const [slackFolderDetailDraft, setSlackFolderDetailDraft] = useState('');
  const [isSlackLinkModalOpen, setIsSlackLinkModalOpen] = useState(false);
  const [slackLinkTitleDraft, setSlackLinkTitleDraft] = useState('');
  const [slackLinkUrlDraft, setSlackLinkUrlDraft] = useState('');
  const [isSlackDetailPanelOpen, setIsSlackDetailPanelOpen] = useState(false);
  const [activeSlackDetailTab, setActiveSlackDetailTab] = useState<SlackDetailTabKey>('about');
  const [isNotificationMenuOpen, setIsNotificationMenuOpen] = useState(false);
  // 项目频道整页深色（opt-in，与项目管理工作台共享偏好）；仅项目型非 PMO 频道可用。
  const [isChannelDark, setIsChannelDark] = useState<boolean>(() => readProjectManagementDarkPreference());
  const handleToggleChannelDark = () => {
    setIsChannelDark((current) => {
      const next = !current;
      persistProjectManagementDarkPreference(next);
      return next;
    });
  };
  const [isChannelSidePanelOpen, setIsChannelSidePanelOpen] = useState(false);
  const [discussionSidePanelMode, setDiscussionSidePanelMode] = useState<ChannelSidePanelMode>('groups');
  const [auxiliarySidePanelMode, setAuxiliarySidePanelMode] = useState<ChannelSidePanelMode>('overview');
  const [localPendingListFocusListId, setLocalPendingListFocusListId] = useState<string | undefined>();
  const [channelFoldersByChannel, setChannelFoldersByChannel] = useState<Record<string, ChannelFolderRecord[]>>({});
  const [customSlackFileItemsByChannel, setCustomSlackFileItemsByChannel] = useState<
    Record<string, SlackFileDirectoryItem[]>
  >({});
  const [replyToMessageId, setReplyToMessageId] = useState<string | undefined>();
  const [pendingAttachments, setPendingAttachments] = useState<ChannelMessageAttachmentInput[]>([]);
  const [isSharedPostPanelOpen, setIsSharedPostPanelOpen] = useState(false);
  const [sharedPostTitle, setSharedPostTitle] = useState('');
  const [sharedPostUrl, setSharedPostUrl] = useState('');
  const [documentInsertionMessageId, setDocumentInsertionMessageId] = useState<string | undefined>();
  const [documentInsertionBrdSectionKey, setDocumentInsertionBrdSectionKey] = useState<ProjectBrdSectionKey>(
    fixedProjectBrdSections[0].key,
  );
  const [documentInsertionThreadRootMessageId, setDocumentInsertionThreadRootMessageId] = useState<string | undefined>();
  const [listInsertionMessageId, setListInsertionMessageId] = useState<string | undefined>();
  const [listInsertionThreadRootMessageId, setListInsertionThreadRootMessageId] = useState<string | undefined>();
  const [copiedMessageId, setCopiedMessageId] = useState<string | undefined>();
  const [linkedMessageId, setLinkedMessageId] = useState<string | undefined>(() => getLinkedMessageIdFromHash());
  const [activeThreadRootMessageId, setActiveThreadRootMessageId] = useState<string | undefined>(
    pendingThreadRootMessageId,
  );
  const settledPendingThreadRootMessageIdRef = useRef<string | undefined>(undefined);
  const [threadSummaryRootMessageId, setThreadSummaryRootMessageId] = useState<string | undefined>();
  const [threadReplyDraft, setThreadReplyDraft] = useState('');
  const [activeDiscussionGroupId, setActiveDiscussionGroupId] = useState('budget-narrative');
  const [discussionGroupMessagesByChannel, setDiscussionGroupMessagesByChannel] = useState<
    Record<string, Record<string, ChannelDiscussionGroupMessage[]>>
  >({});
  const [discussionGroupDraftsByChannel, setDiscussionGroupDraftsByChannel] = useState<
    Record<string, Record<string, string>>
  >({});
  const [discussionGroupAiRoleKeysByChannel, setDiscussionGroupAiRoleKeysByChannel] = useState<
    Record<string, ChannelCanvasRoleAgentKey[]>
  >({});
  const [customDiscussionGroupsByChannel, setCustomDiscussionGroupsByChannel] = useState<
    Record<string, ChannelDiscussionGroup[]>
  >({});
  const [scheduledComposerDrafts, setScheduledComposerDrafts] = useState<SlackScheduledComposerDraft[]>([]);
  const sidePanelBodyRef = useRef<HTMLDivElement | null>(null);
  const relatedDiffs = workspace.relatedDiffs;
  const relatedTopics = workspace.relatedTopics;
  const activeLists = workspace.lists.filter((list) => list.status === 'active');
  const activeCanvases = workspace.canvases.filter((canvas) => canvas.status === 'active');
  const channelWorkbenchModel = useMemo(
    () =>
      buildChannelWorkbenchModel({
        currentActorId,
        workflowDrafts,
        workflowOutboxItems,
        workflowRuns,
        workspace,
      }),
    [currentActorId, workflowDrafts, workflowOutboxItems, workflowRuns, workspace],
  );
  // 项目仪表盘：由稳定的 projectChannelIdById 反查当前项目频道对应的项目项，合并执行快照。
  // 非项目频道解析为 null（仪表盘 tab 也不会出现在这些频道）。
  const projectDashboardModel = useMemo(
    () => resolveProjectDashboardModel(workspace.channel.id, createDemoProjectPriorityItems('channel-project-management')),
    [workspace.channel.id],
  );
  const handleOpenListFromWorkbench = (listId: string) => {
    setLocalPendingListFocusListId(listId);
    onSelectTab('lists');
  };
  const handleOpenWorkflowFromWorkbench = (workflowDraftId?: string) => {
    if (onOpenWorkflowDraft) {
      onOpenWorkflowDraft(workflowDraftId);
      return;
    }

    handleOpenChannelToolDraft('workflow');
  };
  const handleOpenBlockLinkPreview = useCallback((preview: ChannelMessageBlockLinkPreview) => {
    if (typeof window === 'undefined') {
      return;
    }

    const oldURL = window.location.href;
    window.history.pushState(null, '', `${window.location.pathname}${window.location.search}${preview.hash}`);
    const newURL = window.location.href;
    const hashChangeEvent =
      typeof HashChangeEvent === 'function'
        ? new HashChangeEvent('hashchange', { newURL, oldURL })
        : new Event('hashchange');
    window.dispatchEvent(hashChangeEvent);
  }, []);
  const channelFolders = channelFoldersByChannel[workspace.channel.id] ?? defaultChannelFolders;
  const defaultWritableSlackFolderId =
    channelFolders.find((folder) => folder.id === 'folder-channel-links')?.id ?? channelFolders[0]?.id ?? 'all';
  const customSlackFileItems = customSlackFileItemsByChannel[workspace.channel.id] ?? [];
  const customSlackFileItemIds = new Set(customSlackFileItems.map((item) => item.id));
  const discussionGroupAiRoleKeys = discussionGroupAiRoleKeysByChannel[workspace.channel.id] ?? [];
  const customDiscussionGroups = customDiscussionGroupsByChannel[workspace.channel.id] ?? [];
  const slackDetailMembers = useMemo(
    () =>
      Array.from(
        new Map(
          [...workspace.admins, ...workspace.participants, ...workspace.aiParticipants].map((member) => [
            member.id,
            member,
          ]),
        ).values(),
      ),
    [workspace.admins, workspace.aiParticipants, workspace.participants],
  );
  const channelMembersById = new Map(slackDetailMembers.map((member) => [member.id, member]));
  const discussionGroupFocusById = new Map<string, string>([
    ['budget-narrative', '围绕预算审批阻塞、价值叙事和 ROI 论据沉淀可复用说法。'],
    ['customer-samples', '沉淀客户样本、典型场景和可复述的客户证据。'],
    ['roi-materials', '集中整理 ROI 证明链、反证材料和预算会需要的补充数据。'],
    ...customDiscussionGroups.map(
      (group) => [group.id, group.focus ?? `围绕 ${group.label} 聚合上下文。`] as const,
    ),
  ]);
  const discussionGroupSeedMessagesById = useMemo<Record<string, ChannelDiscussionGroupMessage[]>>(
    () => ({
      'budget-narrative': workspace.messages
        .filter((message) => /预算|审批|champion/i.test(message.content))
        .slice(0, 3)
        .map((message) => ({
          authorLabel: message.authorName,
          authorType: message.authorKind === 'human' ? 'human' : 'ai',
          createdAt: message.createdAt,
          id: `discussion-seed-${message.id}`,
          text: message.content,
        })),
      'customer-samples': workspace.messages
        .filter((message) => message.content.includes('客户'))
        .slice(0, 3)
        .map((message) => ({
          authorLabel: message.authorName,
          authorType: message.authorKind === 'human' ? 'human' : 'ai',
          createdAt: message.createdAt,
          id: `discussion-seed-${message.id}`,
          text: message.content,
        })),
      'roi-materials': workspace.messages
        .filter((message) => /roi/i.test(message.content))
        .slice(0, 3)
        .map((message) => ({
          authorLabel: message.authorName,
          authorType: message.authorKind === 'human' ? 'human' : 'ai',
          createdAt: message.createdAt,
          id: `discussion-seed-${message.id}`,
          text: message.content,
        })),
    }),
    [workspace.messages],
  );
  const localDiscussionGroupMessages = discussionGroupMessagesByChannel[workspace.channel.id] ?? {};
  const discussionGroupDrafts = discussionGroupDraftsByChannel[workspace.channel.id] ?? {};
  const baseDiscussionGroups = [
    {
      id: 'budget-narrative',
      label: '预算审批叙事',
      focus: discussionGroupFocusById.get('budget-narrative'),
      count:
        (discussionGroupSeedMessagesById['budget-narrative']?.length ?? 0) +
        (localDiscussionGroupMessages['budget-narrative']?.length ?? 0),
    },
    {
      id: 'customer-samples',
      label: '客户样本',
      focus: discussionGroupFocusById.get('customer-samples'),
      count:
        (discussionGroupSeedMessagesById['customer-samples']?.length ?? 0) +
        (localDiscussionGroupMessages['customer-samples']?.length ?? 0),
    },
    {
      id: 'roi-materials',
      label: 'ROI材料',
      focus: discussionGroupFocusById.get('roi-materials'),
      count:
        (discussionGroupSeedMessagesById['roi-materials']?.length ?? 0) +
        (localDiscussionGroupMessages['roi-materials']?.length ?? 0),
    },
  ];
  const channelDiscussionGroups = [...baseDiscussionGroups, ...customDiscussionGroups].map((group) => ({
    ...group,
    count:
      group.count ||
      (discussionGroupSeedMessagesById[group.id]?.length ?? 0) + (localDiscussionGroupMessages[group.id]?.length ?? 0),
  }));
  const activeDiscussionGroup =
    channelDiscussionGroups.find((group) => group.id === activeDiscussionGroupId) ?? channelDiscussionGroups[0];
  const activeDiscussionGroupMessages = activeDiscussionGroup
    ? [
        ...(discussionGroupSeedMessagesById[activeDiscussionGroup.id] ?? []),
        ...(localDiscussionGroupMessages[activeDiscussionGroup.id] ?? []),
      ]
    : [];
  const activeDiscussionGroupDraft = activeDiscussionGroup ? discussionGroupDrafts[activeDiscussionGroup.id] ?? '' : '';
  const availableSidePanelModes = activeTab === 'discussion' ? discussionSidePanelModes : nonDiscussionSidePanelModes;
  const activeSidePanelMode = activeTab === 'discussion' ? discussionSidePanelMode : auxiliarySidePanelMode;
  const composerMentionOptions = useMemo(
    () =>
      [...workspace.admins, ...workspace.participants, ...workspace.aiParticipants]
        .map((member) => ({
          detail: member.role,
          id: member.id,
          label: `@${member.name}`,
        }))
        .filter((option, index, all) => all.findIndex((candidate) => candidate.label === option.label) === index),
    [workspace.admins, workspace.aiParticipants, workspace.participants],
  );
  const channelSearchResults = useMemo(() => {
    const normalizedQuery = channelSearchQuery.trim().toLowerCase();
    const baseResults = [
      ...workspace.messages.map((message) => ({
        detail: `${message.authorName} · ${new Date(message.createdAt).toLocaleString('zh-CN')}`,
        id: `message-${message.id}`,
        label: message.content,
        type: '消息',
      })),
      ...activeCanvases.map((canvas) => ({
        detail: `${workspace.canvasBlocks.filter((block) => block.canvasId === canvas.id).length} 个内容块`,
        id: `canvas-${canvas.id}`,
        label: formatChannelDocumentTitle(canvas.title),
        type: '画板',
      })),
      ...activeLists.map((list) => ({
        detail: `${workspace.listItems.filter((item) => item.listId === list.id).length} 个条目`,
        id: `list-${list.id}`,
        label: list.title.trim() || '未命名表格',
        type: 'List',
      })),
      ...workspace.relatedTopics.map((topic, index) => ({
        detail: `频道相关主题 · ${topic.status} · heat ${topic.heat}`,
        id: `topic-${topic.id || index}`,
        label: topic.title,
        type: '主题',
      })),
    ];

    if (!normalizedQuery) {
      return baseResults.slice(0, 8);
    }

    return baseResults
      .filter((result) => `${result.label} ${result.detail} ${result.type}`.toLowerCase().includes(normalizedQuery))
      .slice(0, 8);
  }, [
    activeCanvases,
    activeLists,
    channelSearchQuery,
    workspace.canvasBlocks,
    workspace.listItems,
    workspace.messages,
    workspace.relatedTopics,
  ]);

  useEffect(() => {
    if (sidePanelBodyRef.current) {
      sidePanelBodyRef.current.scrollTop = 0;
    }
  }, [activeSidePanelMode, activeTab]);
  const slackFileDirectoryItems: SlackFileDirectoryItem[] = [
    ...workspace.messages.flatMap((message) =>
      (message.attachments ?? []).map((attachment) => ({
        actionLabel: '打开附件来源',
        detail: `${attachment.mimeType} · ${formatSlackDirectoryFileSize(attachment.size)}`,
        folderId: 'folder-channel-links',
        id: `attachment-${message.id}-${attachment.id}`,
        kind: 'attachment' as const,
        owner: attachment.uploaderName,
        sourceLabel: `消息 · ${message.authorName}`,
        sourceUrl: attachment.url,
        targetId: message.id,
        title: attachment.name,
        updatedAt: attachment.createdAt,
      })),
    ),
    ...workspace.messages
      .filter((message) => message.sharedPost)
      .map((message) => ({
        actionLabel: '打开分享来源',
        detail: message.sharedPost?.url ?? message.content,
        folderId: 'folder-channel-links',
        id: `shared-post-${message.id}`,
        kind: 'shared_post' as const,
        owner: message.authorName,
        sourceLabel: message.sharedPost?.sourceLabel ?? '分享链接',
        sourceUrl: message.sharedPost?.url,
        targetId: message.id,
        title: message.sharedPost?.title ?? '共享帖子',
        updatedAt: message.createdAt,
      })),
    ...activeCanvases.map((canvas) => ({
      actionLabel: '打开文档',
      detail: `${workspace.canvasBlocks.filter((block) => block.canvasId === canvas.id).length} 个内容块`,
      folderId: 'folder-channel-documents',
      id: `document-${canvas.id}`,
      kind: 'document' as const,
      owner: channelMembersById.get(canvas.createdBy)?.name ?? canvas.createdBy,
      sourceLabel: 'Canvas 文档',
      targetId: canvas.id,
      title: formatChannelDocumentTitle(canvas.title),
      updatedAt: canvas.updatedAt,
    })),
    ...activeLists.map((list) => ({
      actionLabel: '打开 List',
      detail: `${list.fields.length} 个字段 · ${workspace.listItems.filter((item) => item.listId === list.id).length} 个条目`,
      folderId: 'folder-channel-documents',
      id: `list-${list.id}`,
      kind: 'list' as const,
      owner: channelMembersById.get(list.createdBy)?.name ?? list.createdBy,
      sourceLabel: '频道 List',
      targetId: list.id,
      title: list.title.trim() || '未命名表格',
      updatedAt: list.updatedAt,
    })),
    ...customSlackFileItems,
  ];
  const slackFileDirectoryCounts = slackFileDirectoryItems.reduce<Record<SlackFileDirectoryKind | 'all', number>>(
    (counts, item) => ({
      ...counts,
      all: counts.all + 1,
      [item.kind]: counts[item.kind] + 1,
    }),
    { all: 0, attachment: 0, shared_post: 0, document: 0, list: 0 },
  );
  const effectiveSelectedSlackFolderId =
    selectedSlackFolderId !== 'all' && !channelFolders.some((folder) => folder.id === selectedSlackFolderId)
      ? channelFolders[0]?.id ?? 'all'
      : selectedSlackFolderId;
  const isSlackFilesOpen = slackFilesOpenChannelId === workspace.channel.id;
  const isSlackFilesPanelVisible = isSlackFilesOpen || activeToolDraft === 'folder';
  const isFolderToolActive = activeToolDraft === 'folder';
  const isSlackFilesWorkspaceFocus = isSlackFilesPanelVisible && activeTab === 'discussion' && activeToolDraft !== 'folder';
  const isSlackFolderScopeActive = activeToolDraft === 'folder' || effectiveSelectedSlackFolderId !== 'all';
  const isToolFullscreenTab = isChannelToolTab(activeTab);
  const isChannelSidePanelVisible =
    isChannelSidePanelOpen && !isToolFullscreenTab && !isSlackFilesWorkspaceFocus && !isFolderToolActive;
  const resetSlackFilesInteractionState = useCallback(() => {
    setSlackFilesPanelMode(null);
    setSelectedSlackFileId(undefined);
    setSelectedSlackFolderId('all');
    setSlackFilesKindFilter('all');
    setSlackFilesQuery('');
    setSlackFilesStatus('');
    setIsSlackFolderCreateOpen(false);
    setIsSlackLinkModalOpen(false);
  }, []);

  const filteredSlackFileDirectoryItems = slackFileDirectoryItems.filter((item) => {
    const normalizedQuery = slackFilesQuery.trim().toLowerCase();
    const matchesKind = slackFilesKindFilter === 'all' || item.kind === slackFilesKindFilter;
    const matchesFolder =
      effectiveSelectedSlackFolderId === 'all' || item.folderId === effectiveSelectedSlackFolderId;
    const matchesQuery =
      !normalizedQuery ||
      `${item.title} ${item.detail} ${item.sourceLabel} ${item.owner ?? ''}`
        .toLowerCase()
        .includes(normalizedQuery);

    return matchesKind && matchesFolder && matchesQuery;
  });
  const selectedSlackFileDirectoryItem =
    filteredSlackFileDirectoryItems.find((item) => item.id === selectedSlackFileId) ??
    filteredSlackFileDirectoryItems[0] ??
    slackFileDirectoryItems[0];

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
  const listIdsByThreadId = new Map<string, Set<string>>();
  for (const item of workspace.listItems) {
    const threadRefs = item.sourceRefs.filter((ref) => ref.startsWith('thread:'));
    for (const ref of threadRefs) {
      const threadId = ref.slice('thread:'.length);
      const listIds = listIdsByThreadId.get(threadId) ?? new Set<string>();
      listIds.add(item.listId);
      listIdsByThreadId.set(threadId, listIds);
    }
  }
  const canvasIdsByThreadId = new Map<string, Set<string>>();
  for (const block of workspace.canvasBlocks) {
    const threadRefs = block.sourceRefs.filter((ref) => ref.startsWith('thread:'));
    for (const ref of threadRefs) {
      const threadId = ref.slice('thread:'.length);
      const canvasIds = canvasIdsByThreadId.get(threadId) ?? new Set<string>();
      canvasIds.add(block.canvasId);
      canvasIdsByThreadId.set(threadId, canvasIds);
    }
  }
  const listInsertionMessage = workspace.messages.find((message) => message.id === listInsertionMessageId);
  const documentInsertionMessage = workspace.messages.find((message) => message.id === documentInsertionMessageId);
  const documentInsertionThreadRootMessage = documentInsertionThreadRootMessageId
    ? workspace.messages.find((message) => message.id === documentInsertionThreadRootMessageId)
    : undefined;
  const documentInsertionThread = documentInsertionThreadRootMessage
    ? workspace.threads.find((thread) => thread.rootMessageId === documentInsertionThreadRootMessage.id)
    : undefined;
  const documentInsertionThreadReplies = documentInsertionThreadRootMessage
    ? workspace.messages
        .filter((message) => message.replyToMessageId === documentInsertionThreadRootMessage.id)
        .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    : [];
  const listInsertionThreadRootMessage = listInsertionThreadRootMessageId
    ? workspace.messages.find((message) => message.id === listInsertionThreadRootMessageId)
    : undefined;
  const listInsertionThread = listInsertionThreadRootMessage
    ? workspace.threads.find((thread) => thread.rootMessageId === listInsertionThreadRootMessage.id)
    : undefined;
  const listInsertionThreadReplies = listInsertionThreadRootMessage
    ? workspace.messages
        .filter((message) => message.replyToMessageId === listInsertionThreadRootMessage.id)
        .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    : [];
  const activeThreadRootMessage = activeThreadRootMessageId
    ? workspace.messages.find((message) => message.id === activeThreadRootMessageId)
    : undefined;
  const activeThread = activeThreadRootMessage
    ? workspace.threads.find((thread) => thread.rootMessageId === activeThreadRootMessage.id)
    : undefined;
  const activeThreadReplies = useMemo(
    () =>
      activeThreadRootMessage
        ? workspace.messages
            .filter((message) => message.replyToMessageId === activeThreadRootMessage.id)
            .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
        : [],
    [activeThreadRootMessage, workspace.messages],
  );
  const activeThreadSummary = useMemo(() => {
    if (!activeThreadRootMessage || threadSummaryRootMessageId !== activeThreadRootMessage.id) {
      return undefined;
    }

    return buildChannelThreadSummary({
      rootMessage: activeThreadRootMessage,
      replies: activeThreadReplies,
    });
  }, [activeThreadReplies, activeThreadRootMessage, threadSummaryRootMessageId]);
  const activeThreadBlockLinkPreviewsByMessageId = useMemo(() => {
    if (!activeThreadRootMessage) {
      return {};
    }

    const messages = [activeThreadRootMessage, ...activeThreadReplies];
    return Object.fromEntries(
      messages
        .map((message) => [
          message.id,
          buildChannelMessageBlockLinkPreviews({
            blocks: workspace.canvasBlocks,
            canvases: workspace.canvases,
            channel: workspace.channel,
            content: message.content,
          }),
        ] as const)
        .filter(([, previews]) => previews.length > 0),
    );
  }, [activeThreadReplies, activeThreadRootMessage, workspace.canvasBlocks, workspace.canvases, workspace.channel]);
  const activeThreadRelatedArtifacts = useMemo<ChannelThreadRelatedArtifact[]>(() => {
    if (!activeThread) {
      return [];
    }

    const threadRef = `thread:${activeThread.id}`;
    const relatedArtifacts: ChannelThreadRelatedArtifact[] = [];

    for (const canvas of activeCanvases) {
      const blocks = workspace.canvasBlocks.filter(
        (block) => block.canvasId === canvas.id && block.sourceRefs.includes(threadRef),
      );
      if (blocks.length === 0) {
        continue;
      }

      const canvasTitle = formatChannelDocumentTitle(canvas.title);
      relatedArtifacts.push({
        detail: blocks.map((block) => block.title).join(' / '),
        id: `thread-related-document-${canvas.id}`,
        kind: 'document',
        onOpen: () => onOpenCanvasArtifact(canvas.id),
        title: canvasTitle,
      });
    }

    for (const list of activeLists) {
      const items = workspace.listItems.filter(
        (item) => item.listId === list.id && item.sourceRefs.includes(threadRef),
      );
      if (items.length === 0) {
        continue;
      }

      const listTitle = list.title.trim() || '未命名表格';
      relatedArtifacts.push({
        detail: items.map((item) => item.title).join(' / '),
        id: `thread-related-list-${list.id}`,
        kind: 'list',
        onOpen: () => onOpenListItemArtifact(items[0].id),
        title: listTitle,
      });
    }

    for (const signalSummary of signalLinkedChannelThreadSummaries) {
      if (signalSummary.threadId !== activeThread.id) {
        continue;
      }

      relatedArtifacts.push({
        detail: `状态：${signalSummary.status}`,
        id: `thread-related-signal-${signalSummary.id}`,
        kind: 'signal',
        title: signalSummary.title,
      });
    }

    return relatedArtifacts;
  }, [
    activeCanvases,
    activeLists,
    activeThread,
    onOpenCanvasArtifact,
    onOpenListItemArtifact,
    signalLinkedChannelThreadSummaries,
    workspace.canvasBlocks,
    workspace.listItems,
  ]);
  const threadsByRootMessageId = new Map(workspace.threads.map((thread) => [thread.rootMessageId, thread]));
  const threadRootMessageIds = new Set(threadsByRootMessageId.keys());
  const channelStreamMessages = workspace.messages.filter(
    (message) => !message.replyToMessageId || !threadRootMessageIds.has(message.replyToMessageId),
  );
  const threadReplyCountsByRootMessageId = new Map<string, number>();
  const threadRepliesByRootMessageId = new Map<string, ChannelMessage[]>();
  for (const message of workspace.messages) {
    if (!message.replyToMessageId) {
      continue;
    }

    const threadReplies = threadRepliesByRootMessageId.get(message.replyToMessageId) ?? [];
    threadReplies.push(message);
    threadRepliesByRootMessageId.set(message.replyToMessageId, threadReplies);
    threadReplyCountsByRootMessageId.set(
      message.replyToMessageId,
      (threadReplyCountsByRootMessageId.get(message.replyToMessageId) ?? 0) + 1,
    );
  }
  for (const [rootMessageId, replies] of threadRepliesByRootMessageId.entries()) {
    threadRepliesByRootMessageId.set(
      rootMessageId,
      replies.sort((left, right) => left.createdAt.localeCompare(right.createdAt)),
    );
  }
  for (const thread of workspace.threads) {
    const visibleReplyCount = threadReplyCountsByRootMessageId.get(thread.rootMessageId) ?? 0;
    threadReplyCountsByRootMessageId.set(thread.rootMessageId, Math.max(visibleReplyCount, thread.replyCount));
  }
  const unreadThreadRootMessageIds = new Set(
    workspace.threads
      .filter((thread) => thread.unreadByUserIds.includes(currentActorId))
      .map((thread) => thread.rootMessageId),
  );
  const canvasBlockDiscussionIds = new Set(
    workspace.canvasBlocks
      .flatMap((block) => block.sourceRefs)
      .filter((ref) => ref.startsWith('discussion:'))
      .map((ref) => ref.slice('discussion:'.length)),
  );
  const replyToMessage = replyToMessageId
    ? workspace.messages.find((message) => message.id === replyToMessageId)
    : undefined;
  const isAgentHubFollowUpReply = hasAgentHubExecutionSourceRef(replyToMessage);
  const composerInputPlaceholder = isAgentHubFollowUpReply
    ? '追问 AgentHub，补充你的问题或上下文'
    : '输入观点、证据、链接或 @AI 请求协助';
  const sharedPost = sharedPostTitle.trim()
    ? {
        title: sharedPostTitle.trim(),
        ...(sharedPostUrl.trim() ? { url: sharedPostUrl.trim() } : {}),
      }
    : undefined;
  const selectedComposerShortcut = selectedComposerShortcutId
    ? composerShortcutOptions.find((option) => option.id === selectedComposerShortcutId)
    : undefined;
  const selectedWorkflowShortcutTemplate =
    workflowTemplates.find((template) => template.id === selectedWorkflowShortcutTemplateId) ?? workflowTemplates[0];
  const isWorkflowComposerShortcut = selectedComposerShortcut?.id === 'workflow';
  const draftMessageText = stripChannelMessageHtmlToText(draftMessage);
  const draftMessageRichText = formatChannelMessageRichTextBody(draftMessage);
  const composerShortcutQuery = getComposerShortcutQuery(draftMessageText);
  const visibleComposerShortcutOptions = composerShortcutOptions.filter((option) => {
    if (!composerShortcutQuery) {
      return true;
    }

    return `${option.label} ${option.description}`.toLowerCase().includes(composerShortcutQuery);
  });
  const shouldShowComposerShortcutMenu =
    !selectedComposerShortcut &&
    (draftMessageText.trimStart().startsWith('/') || draftMessageText.trimStart().startsWith('、'));
  const commandPreview = buildChannelWorkflowCommandPreview(draftMessageText);
  const threadReplyDraftText = stripChannelMessageHtmlToText(threadReplyDraft);
  const canSend = isWorkflowComposerShortcut
    ? Boolean(selectedWorkflowShortcutTemplate)
    : commandPreview
    ? commandPreview.isReady
    : Boolean(selectedComposerShortcut) || draftMessageText.trim().length > 0 || pendingAttachments.length > 0 || Boolean(sharedPost);
  const canScheduleMessage = draftMessageText.trim().length > 0 || pendingAttachments.length > 0 || Boolean(sharedPost);
  const submitButtonLabel = commandPreview && !isWorkflowComposerShortcut ? '执行命令' : '发送';
  const canSendThreadReply = Boolean(activeThreadRootMessage && threadReplyDraftText.trim());
  const isComposerPopoverVisible =
    isSharedPostPanelOpen ||
    Boolean(activeComposerToolPanel && activeComposerToolPanel !== 'video' && activeComposerToolPanel !== 'audio');
  const composerPopoverStyle = {
    '--composer-popover-max-height': `${composerPopoverLayout.maxHeight}px`,
  } as CSSProperties;

  useLayoutEffect(() => {
    if (!isComposerPopoverVisible) {
      return undefined;
    }

    const updateComposerPopoverLayout = () => {
      const composerForm = composerFormRef.current;

      if (!composerForm || typeof window === 'undefined') {
        return;
      }

      const rect = composerForm.getBoundingClientRect();
      const viewportHeight = window.innerHeight || 720;
      const gutter = 12;
      const spaceAbove = Math.max(0, rect.top - gutter);
      const spaceBelow = Math.max(0, viewportHeight - rect.bottom - gutter);
      const placement = spaceAbove < 280 && spaceBelow > spaceAbove ? 'below' : 'above';
      const availableSpace = placement === 'below' ? spaceBelow : spaceAbove;
      const maxHeight = Math.max(96, Math.min(420, Math.floor(availableSpace)));

      setComposerPopoverLayout((current) =>
        current.placement === placement && current.maxHeight === maxHeight
          ? current
          : {
              maxHeight,
              placement,
            },
      );
    };

    updateComposerPopoverLayout();
    const animationFrameId = window.requestAnimationFrame(updateComposerPopoverLayout);
    const timeoutId = window.setTimeout(updateComposerPopoverLayout, 120);
    window.addEventListener('resize', updateComposerPopoverLayout);
    window.addEventListener('scroll', updateComposerPopoverLayout, true);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.clearTimeout(timeoutId);
      window.removeEventListener('resize', updateComposerPopoverLayout);
      window.removeEventListener('scroll', updateComposerPopoverLayout, true);
    };
  }, [isComposerPopoverVisible]);

  useLayoutEffect(() => {
    const composerInput = composerInputRef.current;

    if (!composerInput || composerInput.innerHTML === draftMessageRichText) {
      return;
    }

    composerInput.innerHTML = draftMessageRichText;
  }, [draftMessageRichText]);

  useEffect(() => {
    if (!pendingComposerDraft || pendingComposerDraft.channelId !== workspace.channel.id) {
      return;
    }

    const nextDraftMessage = formatChannelMessageRichTextBody(pendingComposerDraft.body);
    const nextDraftSourceRefs = pendingComposerDraft.sourceRefs ?? [];
    const nextDraftSourceLabel = pendingComposerDraft.sourceLabel;
    window.requestAnimationFrame(() => {
      setDraftMessage(nextDraftMessage);
      setDraftSourceRefs(nextDraftSourceRefs);
      setDraftSourceLabel(nextDraftSourceLabel);
      focusComposerInputEnd(composerInputRef.current);
      onComposerDraftSettled?.(pendingComposerDraft.id);
    });
  }, [onComposerDraftSettled, pendingComposerDraft, workspace.channel.id]);

  const channelDisplayName = getChannelNavigationLabel(workspace.channel);
  const isProjectGovernanceChannel = workspace.channel.id === 'channel-project-management';
  // 真实项目频道：id 命中优先级项 → 项目频道映射集合，用于反向导航回优先级管理排名（F1）。
  const isMappedProjectChannel = useMemo(
    () => Object.values(projectChannelIdByTitle).includes(workspace.channel.id),
    [workspace.channel.id],
  );
  const isProjectPriorityView = isProjectGovernanceChannel && activeTab === 'priority';
  // 深色资格：项目型频道（有日历 tab 的那类）且非 PMO 治理频道；只有这里给深色开关与作用域。
  const isProjectDarkEligibleChannel = workspace.channel.type === '项目型' && !isProjectGovernanceChannel;
  const isChannelDarkActive = isProjectDarkEligibleChannel && isChannelDark;
  const channelHeaderDisplayName = isProjectPriorityView ? '项目优先级' : channelDisplayName;
  const currentActorLabel = channelMembersById.get(currentActorId)?.name ?? '你';
  // Phase 3b：订阅本频道其他人的「正在输入」（排除自己），渲染在输入框上方。
  const typingUsers = useRealtimeTypingUsers(workspace.channel.id, currentActorId);
  const typingIndicatorText = formatTypingIndicator(typingUsers);
  const activeSlackFolderRecord =
    effectiveSelectedSlackFolderId === 'all'
      ? undefined
      : channelFolders.find((folder) => folder.id === effectiveSelectedSlackFolderId);
  const slackWriteTargetFolderId =
    effectiveSelectedSlackFolderId === 'all' ? defaultWritableSlackFolderId : effectiveSelectedSlackFolderId;
  const activeSlackWriteFolderRecord = channelFolders.find((folder) => folder.id === slackWriteTargetFolderId);
  const canWriteToSlackFolder = Boolean(activeSlackWriteFolderRecord);
  const handleSelectSlackFolder = useCallback((folderId: string) => {
    setSelectedSlackFolderId(folderId);
    setSelectedSlackFileId(undefined);
    setSlackFilesPanelMode(null);
  }, []);
  const openSlackFilesPanel = useCallback((scope: 'all' | 'folder' = 'all') => {
    void scope;
    resetSlackFilesInteractionState();
    setSlackFilesOpenChannelId(workspace.channel.id);
  }, [resetSlackFilesInteractionState, workspace.channel.id]);
  const closeSlackFilesWorkspace = useCallback(() => {
    setSlackFilesOpenChannelId(undefined);
    resetSlackFilesInteractionState();
    if (activeToolDraft === 'folder') {
      onCloseToolDraft?.();
    }
  }, [activeToolDraft, onCloseToolDraft, resetSlackFilesInteractionState]);
  const handleSelectChannelWorkspaceTab = useCallback(
    (tab: ChannelWorkspaceTabKey) => {
      if (tab !== activeTab || activeToolDraft === 'folder' || isSlackFilesOpen) {
        setSlackFilesOpenChannelId(undefined);
        resetSlackFilesInteractionState();
      }

      if (activeToolDraft === 'folder') {
        onCloseToolDraft?.();
      }

      onSelectTab(tab);
    },
    [activeTab, activeToolDraft, isSlackFilesOpen, onCloseToolDraft, onSelectTab, resetSlackFilesInteractionState],
  );
  const handleOpenChannelToolDraft = useCallback(
    (draft: ChannelToolDraftKey) => {
      if (draft === 'folder') {
        resetSlackFilesInteractionState();
        setSlackFilesOpenChannelId(undefined);
      }

      onOpenToolDraft?.(draft);
    },
    [onOpenToolDraft, resetSlackFilesInteractionState],
  );
  const handleOpenInitiationReviewDiscussion = useCallback(
    (snapshot: ProjectInitiationSnapshot) => {
      const existingReviewMessage = findProjectInitiationReviewMessage(workspace.messages, snapshot);

      if (existingReviewMessage) {
        handleSelectChannelWorkspaceTab('discussion');
        setSelectedComposerShortcutId(undefined);
        setSelectedWorkflowShortcutTemplateId(undefined);
        setActiveComposerToolPanel(null);
        setDraftMessage('');
        setDraftPoll(undefined);
        setDraftSourceRefs([]);
        setDraftSourceLabel(undefined);
        setReplyToMessageId(undefined);

        if (composerInputRef.current) {
          composerInputRef.current.innerHTML = '';
        }

        if (activeThreadRootMessageId !== existingReviewMessage.id) {
          setThreadSummaryRootMessageId(undefined);
        }

        setActiveThreadRootMessageId(existingReviewMessage.id);
        if (!stripChannelMessageHtmlToText(threadReplyDraft).trim()) {
          setThreadReplyDraft(formatChannelMessageRichTextBody(buildProjectInitiationReviewReplyDraft(snapshot)));
        }
        onCreateThread(existingReviewMessage);
        return;
      }

      const draft = buildProjectInitiationReviewDiscussionDraft(snapshot);
      const nextDraftMessage = formatChannelMessageRichTextBody(draft.body);

      handleSelectChannelWorkspaceTab('discussion');
      setSelectedComposerShortcutId(undefined);
      setSelectedWorkflowShortcutTemplateId(undefined);
      setActiveComposerToolPanel(null);
      setDraftMessage(nextDraftMessage);
      setDraftPoll(buildProjectInitiationReviewPoll(snapshot));
      setDraftSourceRefs(draft.sourceRefs);
      setDraftSourceLabel(draft.sourceLabel);

      window.requestAnimationFrame(() => {
        if (composerInputRef.current) {
          composerInputRef.current.innerHTML = nextDraftMessage;
          focusComposerInputEnd(composerInputRef.current);
        }
      });
    },
    [activeThreadRootMessageId, handleSelectChannelWorkspaceTab, onCreateThread, threadReplyDraft, workspace.messages],
  );
  const projectInitiationReviewSignals = useMemo<Record<string, ProjectInitiationReviewDiscussionSignal>>(() => {
    const signals: Record<string, ProjectInitiationReviewDiscussionSignal> = {};

    for (const snapshot of projectInitiationSnapshots) {
      const reviewMessage = findProjectInitiationReviewMessage(workspace.messages, snapshot);

      if (!reviewMessage) {
        continue;
      }

      const voteOptions =
        reviewMessage.poll?.options.map((option) => ({
          label: option.label,
          votes: option.voterIds.length,
        })) ?? [];
      const leadingVoteOption = [...voteOptions].sort((left, right) => right.votes - left.votes)[0];
      const myVoteOption = currentActorId
        ? reviewMessage.poll?.options.find((option) => option.voterIds.includes(currentActorId))
        : undefined;

      signals[snapshot.id] = {
        leadingVoteOptionLabel:
          leadingVoteOption && leadingVoteOption.votes > 0 ? leadingVoteOption.label : undefined,
        messageId: reviewMessage.id,
        myVoteOptionLabel: myVoteOption?.label,
        totalVotes: voteOptions.reduce((sum, option) => sum + option.votes, 0),
        voteOptions,
      };
    }

    return signals;
  }, [currentActorId, projectInitiationSnapshots, workspace.messages]);
  const handleSubmitProjectInitiationFromCanvas = useCallback(
    (request: ProjectBrdCanvasSubmissionRequest): ProjectBrdCanvasSubmissionResult => {
      if (!onUpsertProjectInitiationSnapshot) {
        return {
          statusMessage: '已标记申请立项；当前环境未连接项目管理频道立项池。',
          submitted: false,
        };
      }

      const existingOpenSnapshot = projectInitiationSnapshots.find(
        (snapshot) =>
          snapshot.projectChannelId === workspace.channel.id &&
          (snapshot.status === 'submitted' || snapshot.status === 'under_review'),
      );

      if (existingOpenSnapshot) {
        return {
          statusMessage: `已在立项池：${existingOpenSnapshot.projectTitle}，请到项目管理频道继续评审。`,
          submitted: true,
        };
      }

      const brd = buildProjectBrdDocumentFromCanvas({
        blocks: request.blocks,
        canvas: request.canvas,
        projectTitle: workspace.channel.name,
      });
      const milestoneContent = getProjectBrdSectionContent(brd, 'milestonePlan');
      const resourceEstimate = getProjectBrdSectionContent(brd, 'resourceCost') || '待项目 Owner 补充资源估算';
      const milestones = extractProjectInitiationMilestones(milestoneContent);
      const snapshot = createProjectInitiationSnapshot({
        brd,
        committeeReviewerIds: ['member-pmo', 'member-tech-lead'],
        involvedDomainIds: workspace.channel.sectionIds ?? [],
        milestones: milestones.length > 0 ? milestones : ['待项目 Owner 补充里程碑计划'],
        now: new Date().toISOString(),
        ownerId: workspace.admins[0]?.id ?? currentActorId,
        partnerIds: workspace.participants.slice(0, 3).map((member) => member.id),
        projectType: inferProjectTypeFromChannel(workspace.channel),
        resourceEstimate,
        submittedBy: currentActorId,
      });

      onUpsertProjectInitiationSnapshot(snapshot);

      return {
        statusMessage: request.readiness.readyToSubmit
          ? '已提交立项申请，项目管理频道立项池可发起评审讨论。'
          : `已提交立项申请；AI 预检仍发现 ${request.readiness.findings.length} 项待补，评审前建议继续完善。`,
        submitted: true,
      };
    },
    [currentActorId, onUpsertProjectInitiationSnapshot, projectInitiationSnapshots, workspace.admins, workspace.channel, workspace.participants],
  );
  // 文档内「问 AI 主理」：路由到真实 AgentHub 主理 Agent（backend 模式），
  // 后端不可用则回退确定性草案（docAgentClient 内处理）。base 由 app 层注入。
  const handleAskAgentFromDocument = useCallback(
    async (req: { question: string; sectionTitle?: string; sectionText?: string }) => {
      const base =
        cognitiveOsApiMode.mode === 'backend'
          ? cognitiveOsApiMode.backendBaseUrl ?? ''
          : null;
      const controller = new AbortController();
      return askDocumentAgent(
        base,
        currentActorId,
        { ...req, channelName: workspace.channel.name },
        controller.signal,
      );
    },
    [currentActorId, workspace.channel.name],
  );
  const handleRecordSubmittedInitiationDecision = useCallback(
    (snapshot: ProjectInitiationSnapshot, decision: 'approved' | 'revision_requested') => {
      const reviewMessage = findProjectInitiationReviewMessage(workspace.messages, snapshot);

      if (!reviewMessage) {
        return;
      }

      const reviewSignal = projectInitiationReviewSignals[snapshot.id];
      const leadingVoteSummary = reviewSignal?.leadingVoteOptionLabel
        ? `投票摘要：${reviewSignal.leadingVoteOptionLabel} ${reviewSignal.voteOptions?.find((option) => option.label === reviewSignal.leadingVoteOptionLabel)?.votes ?? reviewSignal.totalVotes} 票领先`
        : reviewSignal && reviewSignal.totalVotes > 0
          ? `投票摘要：共 ${reviewSignal.totalVotes} 票`
          : '投票摘要：暂无投票';
      const decisionLabel = decision === 'approved' ? '通过' : '退回修改';
      const nextStep =
        decision === 'approved'
          ? '后续动作：项目进入优先级排序和项目跟进。'
          : '后续动作：请项目 Owner 回到项目频道补齐 BRD 和证据后再次提交。';

      onSendMessage(
        formatChannelMessageRichTextBody([
          `委员会结论：${decisionLabel}`,
          leadingVoteSummary,
          nextStep,
        ].join('\n')),
        reviewMessage.id,
        undefined,
        undefined,
        [`project-initiation-decision:${snapshot.id}`, ...getProjectInitiationReviewSourceRefs(snapshot)],
      );
      setThreadSummaryRootMessageId(undefined);
      setActiveThreadRootMessageId(reviewMessage.id);
      if (decision === 'approved') {
        onEnsureProjectRequirementList?.(snapshot);
      }
      onCreateThread(reviewMessage);
    },
    [onCreateThread, onEnsureProjectRequirementList, onSendMessage, projectInitiationReviewSignals, workspace.messages],
  );
  const draftProjectManagementDiscussionMessage = useCallback(
    (draft: { body: string; sourceLabel: string; sourceRefs: string[] }) => {
      const nextDraftMessage = formatChannelMessageRichTextBody(draft.body);

      handleSelectChannelWorkspaceTab('discussion');
      setSelectedComposerShortcutId(undefined);
      setSelectedWorkflowShortcutTemplateId(undefined);
      setActiveComposerToolPanel(null);
      setReplyToMessageId(undefined);
      setDraftMessage(nextDraftMessage);
      setDraftPoll(undefined);
      setDraftSourceRefs(draft.sourceRefs);
      setDraftSourceLabel(draft.sourceLabel);

      window.requestAnimationFrame(() => {
        if (composerInputRef.current) {
          composerInputRef.current.innerHTML = nextDraftMessage;
          focusComposerInputEnd(composerInputRef.current);
        }
      });
    },
    [handleSelectChannelWorkspaceTab],
  );
  const handleDraftProjectPriorityAnnouncement = useCallback(
    (draft: ProjectPriorityAnnouncementDraft) => draftProjectManagementDiscussionMessage(draft),
    [draftProjectManagementDiscussionMessage],
  );
  const handleDraftProjectTrackingSync = useCallback(
    (draft: ProjectTrackingSyncDraft) => draftProjectManagementDiscussionMessage(draft),
    [draftProjectManagementDiscussionMessage],
  );
  const handleDraftProjectRetrospectiveNote = useCallback(
    (draft: ProjectRetrospectiveNoteDraft) => {
      if (draft.documentPlacement && onCreateProjectRetrospectiveDocument) {
        onCreateProjectRetrospectiveDocument(draft);
        return;
      }

      draftProjectManagementDiscussionMessage(draft);
    },
    [draftProjectManagementDiscussionMessage, onCreateProjectRetrospectiveDocument],
  );
  const handleDraftProjectKnowledgeProposal = useCallback(
    (draft: ProjectKnowledgeProposalDraft) => {
      draftProjectManagementDiscussionMessage(draft);
      if (draft.knowledgeReturn) {
        onPersistProjectKnowledgeReturn?.(draft.knowledgeReturn);
      }
    },
    [draftProjectManagementDiscussionMessage, onPersistProjectKnowledgeReturn],
  );
  const handleDraftProjectKnowledgeProposalFollowUp = useCallback(
    (draft: ProjectKnowledgeProposalFollowUpDraft) => draftProjectManagementDiscussionMessage(draft),
    [draftProjectManagementDiscussionMessage],
  );
  const handleDraftProjectEffectRecapFollowUp = useCallback(
    (draft: ProjectEffectRecapFollowUpDraft) => draftProjectManagementDiscussionMessage(draft),
    [draftProjectManagementDiscussionMessage],
  );
  const handleDraftProjectKnowledgeReturnFollowUp = useCallback(
    (draft: ProjectKnowledgeReturnFollowUpDraft) => draftProjectManagementDiscussionMessage(draft),
    [draftProjectManagementDiscussionMessage],
  );
  const handleDraftProjectLearningArchive = useCallback(
    (draft: ProjectLearningArchiveDraft) => {
      draftProjectManagementDiscussionMessage(draft);
      if (draft.knowledgeReturn) {
        onPersistProjectKnowledgeReturn?.(draft.knowledgeReturn);
      }
    },
    [draftProjectManagementDiscussionMessage, onPersistProjectKnowledgeReturn],
  );
  const handleDraftProjectLearningArchiveFollowUp = useCallback(
    (draft: ProjectLearningArchiveFollowUpDraft) => draftProjectManagementDiscussionMessage(draft),
    [draftProjectManagementDiscussionMessage],
  );
  const handleDraftOntoCoreReturnRequest = useCallback(
    (draft: ProjectOntoCoreReturnRequestDraft) => {
      draftProjectManagementDiscussionMessage(draft);
      if (draft.knowledgeReturn) {
        onPersistProjectKnowledgeReturn?.(draft.knowledgeReturn);
      }
    },
    [draftProjectManagementDiscussionMessage, onPersistProjectKnowledgeReturn],
  );
  const handleAddDiscussionGroupAiRole = (roleKey: ChannelCanvasRoleAgentKey) => {
    setDiscussionGroupAiRoleKeysByChannel((current) => {
      const nextRoleKeys = current[workspace.channel.id] ?? [];
      if (nextRoleKeys.includes(roleKey)) {
        return current;
      }

      return {
        ...current,
        [workspace.channel.id]: [...nextRoleKeys, roleKey],
      };
    });
  };
  const handleCreateDiscussionGroup = ({ focus, label }: { focus: string; label: string }) => {
    const groupId = `discussion-group-${Date.now().toString(36)}`;
    const nextGroup: ChannelDiscussionGroup = {
      count: 0,
      focus,
      id: groupId,
      label,
    };

    setCustomDiscussionGroupsByChannel((current) => ({
      ...current,
      [workspace.channel.id]: [...(current[workspace.channel.id] ?? []), nextGroup],
    }));
    setDiscussionGroupMessagesByChannel((current) => ({
      ...current,
      [workspace.channel.id]: {
        ...(current[workspace.channel.id] ?? {}),
        [groupId]: [
          {
            authorLabel: '通用 AI',
            authorType: 'ai',
            createdAt: new Date().toISOString(),
            id: `discussion-group-ai-${groupId}`,
            text: `我会围绕“${label}”帮你收敛证据、拆分问题并整理下一步动作。`,
          },
        ],
      },
    }));
    setActiveDiscussionGroupId(groupId);
  };
  const handleChangeDiscussionGroupDraft = (value: string) => {
    if (!activeDiscussionGroup) {
      return;
    }

    setDiscussionGroupDraftsByChannel((current) => ({
      ...current,
      [workspace.channel.id]: {
        ...(current[workspace.channel.id] ?? {}),
        [activeDiscussionGroup.id]: value,
      },
    }));
  };
  const handleSubmitDiscussionGroupMessage = () => {
    if (!activeDiscussionGroup) {
      return;
    }

    const draft = activeDiscussionGroupDraft.trim();
    if (!draft) {
      return;
    }

    const createdAt = new Date().toISOString();
    const nextMessages: ChannelDiscussionGroupMessage[] = [
      {
        authorLabel: currentActorLabel,
        authorType: 'human',
        createdAt,
        id: createChannelUiId('discussion-group-message'),
        text: draft,
      },
    ];
    if (/@ai/i.test(draft)) {
      nextMessages.push({
        authorLabel: '通用 AI',
        authorType: 'ai',
        createdAt,
        id: createChannelUiId('discussion-group-ai-reply'),
        text: `收到。我会按“${activeDiscussionGroup.label}”补充可验证证据和下一步建议。`,
      });
    }

    setDiscussionGroupMessagesByChannel((current) => ({
      ...current,
      [workspace.channel.id]: {
        ...(current[workspace.channel.id] ?? {}),
        [activeDiscussionGroup.id]: [...(current[workspace.channel.id]?.[activeDiscussionGroup.id] ?? []), ...nextMessages],
      },
    }));
    setDiscussionGroupDraftsByChannel((current) => ({
      ...current,
      [workspace.channel.id]: {
        ...(current[workspace.channel.id] ?? {}),
        [activeDiscussionGroup.id]: '',
      },
    }));
  };
  const handleListFocusListSettled = (listId: string) => {
    setLocalPendingListFocusListId((current) => (current === listId ? undefined : current));
    onListFocusListSettled?.(listId);
  };
  const handleCreateCanvasFromToolbar = () => {
    const canvasId = onCreateCanvas();
    if (canvasId) {
      onOpenCanvasArtifact(canvasId);
    }

    return canvasId;
  };
  const handleCreateListFromToolbar = () => {
    const listId = onCreateList({ preserveActiveTab: true });
    if (listId) {
      setLocalPendingListFocusListId(listId);
    }

    return listId;
  };
  const handleCreateSlackFolder = () => {
    const title = slackFolderNameDraft.trim();
    if (!title) {
      return;
    }

    const folderId = `folder-${Date.now().toString(36)}`;
    setChannelFoldersByChannel((current) => ({
      ...current,
      [workspace.channel.id]: [
        ...(current[workspace.channel.id] ?? defaultChannelFolders),
        {
          detail: slackFolderDetailDraft.trim() || '频道内整理文件和链接',
          id: folderId,
          title,
        },
      ],
    }));
    setSelectedSlackFolderId(folderId);
    setSlackFolderNameDraft('项目资料');
    setSlackFolderDetailDraft('');
    setIsSlackFolderCreateOpen(false);
    setSlackFilesStatus(`已创建文件夹：${title}`);
  };
  const handleAddSlackLinkToFolder = () => {
    if (!canWriteToSlackFolder || !activeSlackWriteFolderRecord) {
      return;
    }

    const title = slackLinkTitleDraft.trim() || slackLinkUrlDraft.trim();
    const url = slackLinkUrlDraft.trim();
    if (!title || !url) {
      return;
    }

    const createdAt = new Date().toISOString();
    const nextItem: SlackFileDirectoryItem = {
      actionLabel: '打开链接',
      detail: url,
      folderId: slackWriteTargetFolderId,
      id: createChannelUiId('folder-link'),
      kind: 'shared_post',
      owner: currentActorLabel,
      sourceLabel: activeSlackWriteFolderRecord.title,
      sourceUrl: url,
      title,
      updatedAt: createdAt,
    };
    setCustomSlackFileItemsByChannel((current) => ({
      ...current,
      [workspace.channel.id]: [
        ...(current[workspace.channel.id] ?? []),
        nextItem,
      ],
    }));
    setSlackFilesKindFilter('all');
    setSelectedSlackFileId(nextItem.id);
    setSlackFilesPanelMode('detail');
    setSlackLinkTitleDraft('');
    setSlackLinkUrlDraft('');
    setIsSlackLinkModalOpen(false);
    setSlackFilesStatus(`已添加链接：${title}`);
  };
  const handleAddFilesToFolder = async (files: FileList | null) => {
    if (!files || !canWriteToSlackFolder || !activeSlackWriteFolderRecord) {
      return;
    }

    const nextItems = await Promise.all(
      Array.from(files).map(async (file, index) => ({
        actionLabel: '下载文件',
        detail: `${file.type || 'application/octet-stream'} · ${formatSlackDirectoryFileSize(file.size)}`,
        folderId: slackWriteTargetFolderId,
        id: `${createChannelUiId('folder-file')}-${file.name.replace(/[^a-zA-Z0-9_-]/g, '-')}-${file.lastModified || index}`,
        kind: 'attachment' as const,
        owner: currentActorLabel,
        sourceLabel: activeSlackWriteFolderRecord.title,
        sourceUrl: await fileToDataUrl(file, index),
        title: file.name,
        updatedAt: new Date().toISOString(),
      })),
    );

    setCustomSlackFileItemsByChannel((current) => ({
      ...current,
      [workspace.channel.id]: [...(current[workspace.channel.id] ?? []), ...nextItems],
    }));
    setSlackFilesKindFilter('all');
    setSelectedSlackFileId(nextItems[0]?.id);
    setSlackFilesPanelMode('detail');
    setSlackFilesStatus(`已上传 ${nextItems.length} 个文件到 ${activeSlackWriteFolderRecord.title}。`);
  };
  const handleOpenSlackFileDirectoryItem = (item: SlackFileDirectoryItem) => {
    setSelectedSlackFileId(item.id);

    if (item.kind === 'document' && item.targetId) {
      onOpenCanvasArtifact(item.targetId);
      setSlackFilesStatus(`已打开文档：${item.title}`);
      return;
    }

    if (item.kind === 'list' && item.targetId) {
      onSelectTab('lists');
      setLocalPendingListFocusListId(item.targetId);
      setSlackFilesStatus(`已打开 List：${item.title}`);
      return;
    }

    if ((item.kind === 'attachment' || item.kind === 'shared_post') && item.targetId) {
      document.getElementById(`message-${item.targetId}`)?.scrollIntoView?.({
        block: 'center',
        behavior: 'smooth',
      });
      setSlackFilesStatus(`已定位来源：${item.sourceLabel}`);
      return;
    }

    if (item.kind === 'shared_post' && item.sourceUrl) {
      window.open?.(item.sourceUrl, '_blank', 'noopener,noreferrer');
      setSlackFilesStatus(`已打开链接：${item.title}`);
      return;
    }

    if (item.kind === 'attachment' && item.sourceUrl) {
      const downloadLink = document.createElement('a');
      downloadLink.href = item.sourceUrl;
      downloadLink.download = item.title;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      setSlackFilesStatus(`已下载文件：${item.title}`);
      return;
    }

    setSlackFilesStatus(`已选中：${item.title}`);
  };
  const handleDeleteSlackFileDirectoryItem = (item: SlackFileDirectoryItem) => {
    if (!customSlackFileItemIds.has(item.id)) {
      return;
    }

    setCustomSlackFileItemsByChannel((current) => ({
      ...current,
      [workspace.channel.id]: (current[workspace.channel.id] ?? []).filter((currentItem) => currentItem.id !== item.id),
    }));
    if (selectedSlackFileId === item.id) {
      setSelectedSlackFileId(undefined);
      setSlackFilesPanelMode(null);
    }
    setSlackFilesStatus(`已删除：${item.title}`);
  };
  useEffect(() => {
    if (activeThread?.id) {
      onReadThread(activeThread.id);
    }
  }, [activeThread?.id, onReadThread]);

  useEffect(() => {
    if (
      !pendingThreadRootMessageId ||
      settledPendingThreadRootMessageIdRef.current === pendingThreadRootMessageId
    ) {
      return;
    }

    settledPendingThreadRootMessageIdRef.current = pendingThreadRootMessageId;
    onThreadFocusSettled?.(pendingThreadRootMessageId);
  }, [onThreadFocusSettled, pendingThreadRootMessageId]);

  useEffect(() => {
    const handleHashChange = () => {
      setLinkedMessageId(getLinkedMessageIdFromHash());
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);

    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (!linkedMessageId) {
      return;
    }

    document.getElementById(`message-${linkedMessageId}`)?.scrollIntoView?.({
      block: 'center',
      behavior: 'smooth',
    });
  }, [linkedMessageId, workspace.messages.length]);

  const dailyInsight = buildChannelDailyInsight({
    candidate: ideaCandidate,
    externalDigest: externalScanDigest,
    externalSignals: externalScanDigest.signals,
    now: summary.updatedAt,
    retrospectiveLearnings: selectRetrospectiveLearningSignals(knowledgeCandidates, {
      channelId: workspace.channel.id,
    }),
    summary,
    workspace,
  });

  // 回喂给文档 Agent 的业务上下文：从本频道的项目优先级排名（优先级 + 证据强度）与复盘学习回流同步组装；
  // OntoCore 实体分组在草案请求组装期异步解析后再并入（见 useChannelCanvasAgentChat）。
  const documentAgentBusinessContext = useMemo(
    () =>
      buildChannelDocumentAgentBusinessContext({
        priorityRankedItems: projectPriorityRankedItems,
        retrospectiveLearnings: selectRetrospectiveLearningSignals(knowledgeCandidates, {
          channelId: workspace.channel.id,
        }).map((learning) => ({ title: learning.title, summary: learning.summary })),
      }),
    [knowledgeCandidates, projectPriorityRankedItems, workspace.channel.id],
  );

  const handleSubmit = () => {
    if (!canSend) {
      return;
    }

    const outgoingContent =
      draftMessageRichText ||
      sharedPost?.title ||
      (pendingAttachments.length > 0 ? `分享了 ${pendingAttachments.length} 个附件` : '');
    const inferredComposerShortcut =
      selectedComposerShortcut ??
      composerShortcutOptions.find(
        (option) => option.id !== 'workflow' && draftMessageText.trim().startsWith(option.draft),
      );
    const shortcutPayload = inferredComposerShortcut
      ? extractComposerShortcutPayload(draftMessageText, inferredComposerShortcut)
      : '';
    let smartLink: ChannelSmartLinkKey | undefined;

    if (inferredComposerShortcut?.id === 'workflow') {
      const template = selectedWorkflowShortcutTemplate;
      if (!template) {
        return;
      }

      onQueueWorkflowTemplate(template.id);
      smartLink = onSendMessage(`运行工作流程：${template.label}`, replyToMessage?.id, sharedPost, pendingAttachments);
    } else if (commandPreview) {
      smartLink = onExecuteWorkflowCommand(commandPreview, replyToMessage?.id, sharedPost);
    } else if (inferredComposerShortcut?.id === 'canvas') {
      const canvasId = onCreateCanvas();
      if (canvasId) {
        onUpdateCanvas(canvasId, { title: shortcutPayload || '未命名文档' });
        onOpenCanvasArtifact(canvasId);
      } else {
        onSelectTab('canvas');
      }
    } else if (inferredComposerShortcut?.id === 'list') {
      const listId = onCreateList({ preserveActiveTab: true });
      if (listId) {
        onUpdateList(listId, { title: shortcutPayload || '项目待办' });
        setLocalPendingListFocusListId(listId);
      }
      onSelectTab('lists');
    } else if (inferredComposerShortcut?.id === 'remind') {
      smartLink = onSendMessage(`提醒：${shortcutPayload || '未命名提醒'}`, replyToMessage?.id, sharedPost, pendingAttachments);
    } else if (inferredComposerShortcut?.id === 'poll') {
      const pollTitle = shortcutPayload || '未命名投票';
      const poll = buildChannelMessageSingleSelectPoll({
        id: `poll-${workspace.channel.id}-${channelStreamMessages.length + 1}`,
        options: ['同意', '不同意', '需要讨论'],
        title: pollTitle,
      });
      smartLink = onSendMessage(`投票：${pollTitle}`, replyToMessage?.id, sharedPost, pendingAttachments, undefined, poll);
    } else {
      smartLink = onSendMessage(outgoingContent, replyToMessage?.id, sharedPost, pendingAttachments, draftSourceRefs, draftPoll);
    }

    setDraftMessage('');
    setDraftPoll(undefined);
    setDraftSourceRefs([]);
    setDraftSourceLabel(undefined);
    setActiveComposerToolPanel(null);
    setActiveComposerFormats([]);
    setIsComposerLinkDialogOpen(false);
    setComposerLinkUrl('');
    setComposerLinkText('');
    composerLinkRangeRef.current = null;
    setSelectedComposerShortcutId(undefined);
    setSelectedWorkflowShortcutTemplateId(undefined);
    setReplyToMessageId(undefined);
    if (!commandPreview || inferredComposerShortcut?.id === 'workflow') {
      setPendingAttachments([]);
    }
    setSharedPostTitle('');
    setSharedPostUrl('');
    setIsSharedPostPanelOpen(false);
    if (smartLink) {
      setActiveSmartLink(smartLink);
    }
  };

  const handleOpenThread = useCallback((message: ChannelMessage) => {
    if (activeThreadRootMessageId !== message.id) {
      setThreadSummaryRootMessageId(undefined);
    }
    setActiveThreadRootMessageId(message.id);
    onCreateThread(message);
  }, [activeThreadRootMessageId, onCreateThread]);

  const handleDraftMessageChange = (value: string) => {
    const sanitizedValue = formatChannelMessageRichTextBody(value);
    const plainValue = stripChannelMessageHtmlToText(sanitizedValue);

    setDraftMessage(sanitizedValue);

    if (!plainValue.trim()) {
      setSelectedComposerShortcutId(undefined);
      setDraftPoll(undefined);
      setDraftSourceRefs([]);
      return;
    }

    if (selectedComposerShortcut && !plainValue.startsWith(selectedComposerShortcut.draft)) {
      setSelectedComposerShortcutId(undefined);
    }
  };

  const handleComposerInput = () => {
    handleDraftMessageChange(composerInputRef.current?.innerHTML ?? '');
    // Phase 3b：广播「正在输入」（backend 模式；节流在 sender 内做，local 模式静默丢弃）。
    notifyRealtimeTyping(workspace.channel.id);
  };

  const handleSelectComposerShortcut = (shortcutId: ComposerShortcutId) => {
    const shortcut = composerShortcutOptions.find((option) => option.id === shortcutId);
    if (!shortcut) {
      return;
    }

    setSelectedComposerShortcutId(shortcut.id);
    setSelectedWorkflowShortcutTemplateId(shortcut.id === 'workflow' ? (workflowTemplates[0]?.id) : undefined);
    const shortcutDraftHtml = formatChannelMessageRichTextBody(shortcut.draft);
    setDraftMessage(shortcutDraftHtml);
    if (composerInputRef.current) {
      composerInputRef.current.innerHTML = shortcutDraftHtml;
      focusComposerInputEnd(composerInputRef.current);
    }
  };

  const appendToDraftMessage = (value: string) => {
    setDraftMessage((current) => {
      if (!current) {
        return formatChannelMessageRichTextBody(value);
      }

      const currentText = stripChannelMessageHtmlToText(current);
      const separator = currentText.endsWith(' ') || value.startsWith('\n') ? '' : ' ';
      return sanitizeChannelMessageRichTextHtml(
        `${formatChannelMessageRichTextBody(current)}${escapeChannelMessageRichText(`${separator}${value}`).replace(
          /\r?\n/g,
          '<br>',
        )}`,
      );
    });
    requestAnimationFrame(() => focusComposerInputEnd(composerInputRef.current));
  };

  const handleScheduleComposerDraft = (request: SlackSendLaterScheduleRequest) => {
    const content = draftMessageText.trim();
    const attachmentCount = pendingAttachments.length;
    const scheduledContent =
      content || (attachmentCount > 0 ? `分享了 ${attachmentCount} 个附件` : sharedPost?.title ?? '未命名计划消息');

    if (!scheduledContent.trim()) {
      return;
    }

    setScheduledComposerDrafts((current) => [
      {
        attachmentCount,
        content: scheduledContent,
        id: `scheduled-composer-${Date.now()}`,
        scheduledDate: request.scheduledDate,
        scheduledForLabel: request.scheduledForLabel,
        scheduledTime: request.scheduledTime,
      },
      ...current,
    ]);
    setDraftMessage('');
    setPendingAttachments([]);
    setSharedPostTitle('');
    setSharedPostUrl('');
    setIsSharedPostPanelOpen(false);
    setActiveComposerToolPanel(null);
  };

  const handleApplyComposerFormat = (formatId: ComposerFormatId) => {
    const composerInput = composerInputRef.current;
    if (!composerInput || typeof document === 'undefined') {
      return;
    }

    composerInput.focus();
    const selection = window.getSelection();
    const hasSelectionInComposer =
      Boolean(selection?.rangeCount) &&
      Boolean(
        selection?.anchorNode &&
          (composerInput === selection.anchorNode || composerInput.contains(selection.anchorNode)),
      );

    if (!hasSelectionInComposer || selection?.isCollapsed) {
      const range = document.createRange();
      range.selectNodeContents(composerInput);
      selection?.removeAllRanges();
      selection?.addRange(range);
    }

    const selectedText = window.getSelection()?.toString() || stripChannelMessageHtmlToText(draftMessage) || '文本';
    if (formatId === 'link') {
      composerLinkRangeRef.current = window.getSelection()?.rangeCount
        ? window.getSelection()?.getRangeAt(0).cloneRange() ?? null
        : null;
      setComposerLinkText(selectedText);
      setComposerLinkUrl('');
      setIsComposerLinkDialogOpen(true);
      setActiveComposerToolPanel(null);
      return;
    }

    const escapedSelectedText = escapeChannelMessageRichText(selectedText);
    const fallbackHtmlByFormat: Record<ComposerFormatId, string> = {
      bold: `<strong>${escapedSelectedText}</strong>`,
      code: `<code>${escapedSelectedText}</code>`,
      italic: `<em>${escapedSelectedText}</em>`,
      link: escapedSelectedText,
      list: `<ul><li>${escapedSelectedText}</li></ul>`,
      ordered: `<ol><li>${escapedSelectedText}</li></ol>`,
      quote: `<blockquote>${escapedSelectedText}</blockquote>`,
      underline: `<u>${escapedSelectedText}</u>`,
    };
    const commandByFormat: Partial<Record<ComposerFormatId, string>> = {
      bold: 'bold',
      italic: 'italic',
      list: 'insertUnorderedList',
      ordered: 'insertOrderedList',
      underline: 'underline',
    };
    const command = commandByFormat[formatId];
    const didApplyCommand =
      command && typeof document.execCommand === 'function' ? document.execCommand(command, false) : false;

    if (formatId === 'quote' && typeof document.execCommand === 'function') {
      document.execCommand('formatBlock', false, 'blockquote');
    } else if (!didApplyCommand) {
      composerInput.innerHTML = sanitizeChannelMessageRichTextHtml(fallbackHtmlByFormat[formatId]);
    }

    setDraftMessage(sanitizeChannelMessageRichTextHtml(composerInput.innerHTML));
    setActiveComposerFormats((current) =>
      current.includes(formatId) ? current.filter((candidate) => candidate !== formatId) : [...current, formatId],
    );
    requestAnimationFrame(() => focusComposerInputEnd(composerInputRef.current));
  };

  const handleCancelComposerLink = () => {
    composerLinkRangeRef.current = null;
    setComposerLinkText('');
    setComposerLinkUrl('');
    setIsComposerLinkDialogOpen(false);
    requestAnimationFrame(() => focusComposerInputEnd(composerInputRef.current));
  };

  const handleApplyComposerLink = () => {
    const composerInput = composerInputRef.current;
    const normalizedUrl = normalizeComposerLinkUrl(composerLinkUrl);

    if (!composerInput || !normalizedUrl || typeof document === 'undefined') {
      return;
    }

    const linkText = composerLinkText || stripChannelMessageHtmlToText(draftMessage) || normalizedUrl;
    const anchor = document.createElement('a');
    anchor.setAttribute('href', normalizedUrl);
    anchor.textContent = linkText;
    const fallbackContainer = document.createElement('div');
    fallbackContainer.append(anchor.cloneNode(true));
    const fallbackLinkHtml = sanitizeChannelMessageRichTextHtml(fallbackContainer.innerHTML);

    composerInput.focus();
    const selection = window.getSelection();
    const savedRange = composerLinkRangeRef.current;
    const rangeContainer: Node | null = savedRange ? savedRange.commonAncestorContainer : null;
    const isSavedRangeInComposer =
      Boolean(rangeContainer) && (composerInput === rangeContainer || composerInput.contains(rangeContainer));
    let didApplyLink = false;

    if (savedRange && isSavedRangeInComposer) {
      selection?.removeAllRanges();
      selection?.addRange(savedRange);
      savedRange.deleteContents();
      savedRange.insertNode(anchor);
      savedRange.setStartAfter(anchor);
      savedRange.collapse(true);
      selection?.removeAllRanges();
      selection?.addRange(savedRange);
      didApplyLink = true;
    }

    if (!didApplyLink || !stripChannelMessageHtmlToText(composerInput.innerHTML).trim()) {
      composerInput.innerHTML = fallbackLinkHtml;
    }

    const nextDraft = sanitizeChannelMessageRichTextHtml(composerInput.innerHTML);
    composerInput.innerHTML = nextDraft;
    setDraftMessage(nextDraft);
    setActiveComposerFormats((current) => (current.includes('link') ? current : [...current, 'link']));
    composerLinkRangeRef.current = null;
    setComposerLinkText('');
    setComposerLinkUrl('');
    setIsComposerLinkDialogOpen(false);
    requestAnimationFrame(() => focusComposerInputEnd(composerInputRef.current));
  };

  const handleOpenComposerToolPanel = (panel: Exclude<ComposerToolPanel, null>) => {
    setIsSharedPostPanelOpen(false);
    setActiveComposerToolPanel((current) => (current === panel ? null : panel));
  };

  const handleSelectComposerAddMenuAction = (action: SlackComposerAddMenuAction) => {
    if (action === 'canvas') {
      handleSelectComposerShortcut('canvas');
      setActiveComposerToolPanel(null);
      return;
    }

    if (action === 'workflow') {
      handleSelectComposerShortcut('workflow');
      setActiveComposerToolPanel(null);
      return;
    }

    if (action === 'shared-post') {
      setActiveComposerToolPanel(null);
      setIsSharedPostPanelOpen(true);
      return;
    }

    setSelectedComposerShortcutId(undefined);
    setSelectedWorkflowShortcutTemplateId(undefined);
    appendToDraftMessage(`${draftMessageText.trim() ? '\n' : ''}\`\`\`text\n粘贴代码片段\n\`\`\``);
    setActiveComposerToolPanel(null);
  };

  const handleCloseThread = () => {
    setActiveThreadRootMessageId(undefined);
    setDocumentInsertionThreadRootMessageId(undefined);
    setListInsertionThreadRootMessageId(undefined);
    setThreadSummaryRootMessageId(undefined);
  };

  const buildMessagePermalink = (message: ChannelMessage) => {
    const anchor = `message-${message.id}`;

    if (typeof window === 'undefined') {
      return `#${anchor}`;
    }

    return `${window.location.origin}${window.location.pathname}${window.location.search}#${anchor}`;
  };

  const handleCopyMessageLink = (message: ChannelMessage) => {
    const permalink = buildMessagePermalink(message);

    void navigator.clipboard?.writeText?.(permalink).catch(() => undefined);
    setCopiedMessageId(message.id);
  };

  const handleSelectSidePanelMode = (mode: ChannelSidePanelMode) => {
    if (activeTab === 'discussion') {
      setDiscussionSidePanelMode(mode);
      setIsChannelSidePanelOpen(true);
      return;
    }

    if (mode === 'groups' || mode === 'people') {
      return;
    }

    setAuxiliarySidePanelMode(mode);
    setIsChannelSidePanelOpen(true);
  };

  const handleToggleSidePanelFromToolbar = (mode: ChannelSidePanelMode) => {
    if (isChannelSidePanelVisible && activeSidePanelMode === mode) {
      setIsChannelSidePanelOpen(false);
      return;
    }

    handleSelectSidePanelMode(mode);
  };

  const renderChannelQuickActions = (ariaLabel = 'Slack 式频道操作', extraClassName?: string) => (
    <section
      className={['channel-slack-actions', extraClassName].filter(Boolean).join(' ')}
      aria-label={ariaLabel}
    >
      {isProjectDarkEligibleChannel ? (
        <button
          aria-label={isChannelDark ? '切换到浅色频道' : '切换到深色频道'}
          aria-pressed={isChannelDark}
          className={isChannelDark ? 'active' : undefined}
          onClick={handleToggleChannelDark}
          title={isChannelDark ? '切换到浅色频道' : '切换到深色频道'}
          type="button"
        >
          {isChannelDark ? (
            <Sun size={15} aria-hidden="true" />
          ) : (
            <Moon size={15} aria-hidden="true" />
          )}
          <span className="sr-only">{isChannelDark ? '切换到浅色频道' : '切换到深色频道'}</span>
        </button>
      ) : null}
      <button
        aria-label="搜索频道"
        onClick={() => setIsChannelSearchOpen(true)}
        title="搜索频道"
        type="button"
      >
        <Search size={15} aria-hidden="true" />
        <span className="sr-only">搜索频道</span>
      </button>
      <button
        aria-label={isChannelSidePanelVisible ? '收起频道侧栏' : '打开频道侧栏'}
        className={isChannelSidePanelVisible ? 'active' : undefined}
        onClick={() => handleToggleSidePanelFromToolbar('context')}
        title={
          isChannelSidePanelVisible
            ? '收起频道侧栏'
            : channelRightPanelEntries[0]?.description ?? '打开频道侧栏'
        }
        type="button"
      >
        <SlidersHorizontal size={15} aria-hidden="true" />
        <span className="sr-only">{isChannelSidePanelVisible ? '收起频道侧栏' : '打开频道侧栏'}</span>
      </button>
      <button
        aria-label="打开频道文件夹"
        className={isSlackFolderScopeActive ? 'active' : undefined}
        onClick={() => {
          handleOpenChannelToolDraft('folder');
          openSlackFilesPanel('folder');
        }}
        title="文件夹"
        type="button"
      >
        <Folder size={15} aria-hidden="true" />
        <span className="sr-only">文件夹</span>
      </button>
      <button
        aria-label="打开文件目录"
        className={isSlackFilesOpen ? 'active' : undefined}
        onClick={() => {
          if (isSlackFilesOpen && effectiveSelectedSlackFolderId === 'all') {
            setSlackFilesOpenChannelId(undefined);
            return;
          }

          openSlackFilesPanel('all');
        }}
        title="文件目录"
        type="button"
      >
        <Folder size={15} aria-hidden="true" />
        <span className="sr-only">文件目录</span>
      </button>
      <button
        aria-label={isSlackDetailPanelOpen ? '关闭频道详情' : '打开频道详情'}
        className={isSlackDetailPanelOpen ? 'active' : undefined}
        onClick={() => setIsSlackDetailPanelOpen((current) => !current)}
        title={isSlackDetailPanelOpen ? '关闭频道详情' : '打开频道详情'}
        type="button"
      >
        <FileText size={15} aria-hidden="true" />
        <span className="sr-only">{isSlackDetailPanelOpen ? '关闭频道详情' : '打开频道详情'}</span>
      </button>
      <button
        aria-label="通知提醒"
        className={isNotificationMenuOpen ? 'active' : undefined}
        onClick={() => setIsNotificationMenuOpen((current) => !current)}
        title="通知提醒"
        type="button"
      >
        <Bell size={15} aria-hidden="true" />
        <span className="sr-only">通知提醒</span>
      </button>
      <button
        aria-label="打开工作流程构建器"
        onClick={() => handleOpenChannelToolDraft('workflow')}
        title="工作流"
        type="button"
      >
        <Workflow size={15} aria-hidden="true" />
        <span className="sr-only">工作流</span>
      </button>
    </section>
  );

  const handlePinMessage = (message: ChannelMessage) => {
    onPinMessage(message);
    if (activeTab === 'discussion') {
      setDiscussionSidePanelMode('pins');
      setIsChannelSidePanelOpen(true);
      return;
    }

    setAuxiliarySidePanelMode('pins');
    setIsChannelSidePanelOpen(true);
  };

  const handleThreadReplySubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!activeThreadRootMessage || !canSendThreadReply) {
      return;
    }

    onSendMessage(formatChannelMessageRichTextBody(threadReplyDraft), activeThreadRootMessage.id);
    setThreadReplyDraft('');
    setThreadSummaryRootMessageId(undefined);
  };

  const renderSlackFilesWorkspaceHeader = () => {
    const sceneTitle = effectiveSelectedSlackFolderId === 'all' ? '文件与链接' : activeSlackFolderRecord?.title ?? '当前文件夹';

    return (
      <section className="channel-files-scene-header" aria-label="文件工作区导航">
        <div className="channel-files-scene-leading">
          <button className="channel-files-scene-back" onClick={closeSlackFilesWorkspace} type="button">
            <ArrowLeft size={15} aria-hidden="true" />
            返回讨论
          </button>
          <div className="channel-files-scene-copy">
            <span>{channelDisplayName}</span>
            <strong>{sceneTitle}</strong>
          </div>
        </div>
        <div className="channel-files-scene-actions">
          <Badge tone="neutral">{filteredSlackFileDirectoryItems.length} 项</Badge>
        </div>
      </section>
    );
  };

  const renderSlackFilesDirectoryPanel = ({ workspaceScene }: { workspaceScene: boolean }) => {
    const sceneTitle = effectiveSelectedSlackFolderId === 'all' ? '文件与链接' : activeSlackFolderRecord?.title ?? '文件夹';
    const sceneDetail =
      effectiveSelectedSlackFolderId === 'all'
        ? '聚合查看当前频道的文档、Lists、文件和外部链接。'
        : activeSlackFolderRecord?.detail ?? '当前文件夹内容';

    return (
      <section
        aria-label="Slack 式文件目录"
        className={`channel-files-directory-panel${workspaceScene ? ' workspace-scene' : ''}`}
      >
        <div className="channel-files-directory-header">
          <div>
            <span>{effectiveSelectedSlackFolderId === 'all' ? 'Files & links' : 'Folder workspace'}</span>
            <h3>{sceneTitle}</h3>
          </div>
          {workspaceScene ? (
            <Badge tone="neutral">{filteredSlackFileDirectoryItems.length} 项</Badge>
          ) : (
            <button
              aria-label="关闭文件目录"
              className="icon-button"
              onClick={closeSlackFilesWorkspace}
              type="button"
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="channel-files-directory-toolbar">
          <label className="channel-files-directory-search">
            <Search size={16} aria-hidden="true" />
            <input
              aria-label="搜索频道文件"
              onChange={(event) => setSlackFilesQuery(event.target.value)}
              placeholder="搜索文件、链接、文档或 List"
              value={slackFilesQuery}
            />
          </label>
          <div aria-label="文件目录场景" className="channel-files-directory-tools" role="group">
            <div aria-label="文件查看操作" className="channel-files-directory-tool-cluster detail" role="group">
              <button
                aria-label={slackFilesPanelMode === 'filters' ? '收起文件筛选' : '打开文件筛选'}
                className={slackFilesPanelMode === 'filters' ? 'active' : undefined}
                onClick={() => setSlackFilesPanelMode((current) => (current === 'filters' ? null : 'filters'))}
                title={slackFilesPanelMode === 'filters' ? '收起文件筛选' : '打开文件筛选'}
                type="button"
              >
                <SlidersHorizontal size={15} aria-hidden="true" />
                筛选
              </button>
              <button
                className={slackFilesPanelMode === 'detail' ? 'active' : undefined}
                disabled={!selectedSlackFileDirectoryItem}
                onClick={() => setSlackFilesPanelMode((current) => (current === 'detail' ? null : 'detail'))}
                title={selectedSlackFileDirectoryItem ? '查看当前条目详情' : '先选择一个文件、链接或文档'}
                type="button"
              >
                <FileText size={15} aria-hidden="true" />
                详情
              </button>
            </div>
            <div aria-label="文件写入操作" className="channel-files-directory-tool-cluster write" role="group">
              <button onClick={() => setIsSlackFolderCreateOpen(true)} type="button">
                <FolderPlus size={15} aria-hidden="true" />
                新建文件夹
              </button>
              <label
                className={!canWriteToSlackFolder ? 'disabled-file-action' : undefined}
                title={
                  !canWriteToSlackFolder
                    ? '先创建一个文件夹，再上传文件。'
                    : effectiveSelectedSlackFolderId === 'all'
                      ? `上传到默认文件夹：${activeSlackWriteFolderRecord?.title ?? '文件与链接'}`
                      : '上传文件到当前文件夹'
                }
              >
                <Upload size={15} aria-hidden="true" />
                上传文件
                <input
                  aria-label="上传文件到当前文件夹"
                  disabled={!canWriteToSlackFolder}
                  hidden
                  multiple
                  onChange={(event) => {
                    void handleAddFilesToFolder(event.target.files);
                    event.target.value = '';
                  }}
                  type="file"
                />
              </label>
              <button
                disabled={!canWriteToSlackFolder}
                onClick={() => setIsSlackLinkModalOpen(true)}
                title={
                  !canWriteToSlackFolder
                    ? '先创建一个文件夹，再添加链接。'
                    : effectiveSelectedSlackFolderId === 'all'
                      ? `添加到默认文件夹：${activeSlackWriteFolderRecord?.title ?? '文件与链接'}`
                      : '添加链接到当前文件夹'
                }
                type="button"
              >
                <Link size={15} aria-hidden="true" />
                添加链接
              </button>
            </div>
          </div>
        </div>
        <div className="channel-files-directory-folders" aria-label="文件夹列表" role="tablist">
          <button
            aria-selected={effectiveSelectedSlackFolderId === 'all'}
            className={effectiveSelectedSlackFolderId === 'all' ? 'active' : undefined}
            onClick={() => handleSelectSlackFolder('all')}
            role="tab"
            type="button"
          >
            <span>全部</span>
            <strong>{slackFileDirectoryCounts.all}</strong>
          </button>
          {channelFolders.map((folder) => {
            const folderCount = slackFileDirectoryItems.filter((item) => item.folderId === folder.id).length;
            return (
              <button
                aria-selected={effectiveSelectedSlackFolderId === folder.id}
                className={effectiveSelectedSlackFolderId === folder.id ? 'active' : undefined}
                key={folder.id}
                onClick={() => handleSelectSlackFolder(folder.id)}
                role="tab"
                type="button"
              >
                <span>{folder.title}</span>
                <strong>{folderCount}</strong>
              </button>
            );
          })}
        </div>
        <div className="channel-files-directory-folder-context">
          <strong>{sceneTitle}</strong>
          <small>{sceneDetail}</small>
        </div>
        {slackFilesPanelMode === 'filters' && (
          <div aria-label="文件类型筛选" className="channel-files-directory-filters" role="group">
            {(['all', 'attachment', 'shared_post', 'document', 'list'] as Array<SlackFileDirectoryKind | 'all'>).map(
              (kind) => (
                <button
                  className={slackFilesKindFilter === kind ? 'active' : undefined}
                  key={kind}
                  onClick={() => setSlackFilesKindFilter(kind)}
                  type="button"
                >
                  <span>{slackFileDirectoryKindLabels[kind]}</span>
                  <strong>{slackFileDirectoryCounts[kind]}</strong>
                </button>
              ),
            )}
          </div>
        )}
        <div className={`channel-files-directory-body${slackFilesPanelMode === 'detail' ? ' with-detail' : ''}`}>
          <div aria-label="频道文件目录列表" className="channel-files-directory-list">
            {filteredSlackFileDirectoryItems.length > 0 ? (
              filteredSlackFileDirectoryItems.map((item) => {
                const isSelected = selectedSlackFileId === item.id;
                const isRemovable = customSlackFileItemIds.has(item.id);
                return (
                  <div className={`channel-files-directory-row${isSelected ? ' active' : ''}`} key={item.id}>
                    <button
                      aria-label={`查看文件：${item.title}`}
                      className="channel-files-directory-row-main"
                      onClick={() => {
                        setSelectedSlackFileId(item.id);
                        setSlackFilesPanelMode('detail');
                      }}
                      type="button"
                    >
                      <span className="channel-files-directory-kind" aria-hidden="true">
                        {item.kind === 'attachment' ? (
                          <ImageIcon size={15} />
                        ) : item.kind === 'shared_post' ? (
                          <Link size={15} />
                        ) : item.kind === 'document' ? (
                          <FileText size={15} />
                        ) : item.kind === 'list' ? (
                          <Table2 size={15} />
                        ) : null}
                      </span>
                      <span className="channel-files-directory-copy">
                        <strong>{item.title}</strong>
                        <small>{item.detail}</small>
                      </span>
                      <em>{slackFileDirectoryKindLabels[item.kind]}</em>
                    </button>
                    <div className="channel-files-directory-row-actions" aria-label={`文件操作：${item.title}`} role="group">
                      <button
                        aria-label={`${item.actionLabel}：${item.title}`}
                        onClick={() => handleOpenSlackFileDirectoryItem(item)}
                        title={item.actionLabel}
                        type="button"
                      >
                        <ExternalLink size={14} aria-hidden="true" />
                      </button>
                      {isRemovable ? (
                        <button
                          aria-label={`删除文件或链接：${item.title}`}
                          className="danger"
                          onClick={() => handleDeleteSlackFileDirectoryItem(item)}
                          title="删除"
                          type="button"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="channel-files-directory-empty">
                <SlidersHorizontal size={18} aria-hidden="true" />
                <span>没有匹配的频道文件</span>
              </div>
            )}
          </div>
          {slackFilesPanelMode === 'detail' && (
            <aside className="channel-files-directory-detail" aria-label="文件详情">
              {selectedSlackFileDirectoryItem ? (
                <>
                  <div className="channel-files-directory-detail-header">
                    <span>{slackFileDirectoryKindLabels[selectedSlackFileDirectoryItem.kind]}</span>
                    <button
                      aria-label="关闭文件详情"
                      className="icon-button"
                      onClick={() => setSlackFilesPanelMode(null)}
                      type="button"
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  </div>
                  <h4>{selectedSlackFileDirectoryItem.title}</h4>
                  <p>{selectedSlackFileDirectoryItem.detail}</p>
                  <dl>
                    <div>
                      <dt>来源</dt>
                      <dd>{selectedSlackFileDirectoryItem.sourceLabel}</dd>
                    </div>
                    <div>
                      <dt>负责人</dt>
                      <dd>{selectedSlackFileDirectoryItem.owner ?? '频道'}</dd>
                    </div>
                    <div>
                      <dt>更新时间</dt>
                      <dd>
                        {selectedSlackFileDirectoryItem.updatedAt
                          ? new Date(selectedSlackFileDirectoryItem.updatedAt).toLocaleDateString('zh-CN')
                          : '频道内'}
                      </dd>
                    </div>
                  </dl>
                  <button
                    className="primary-action"
                    onClick={() => handleOpenSlackFileDirectoryItem(selectedSlackFileDirectoryItem)}
                    type="button"
                  >
                    <ExternalLink size={15} aria-hidden="true" />
                    {selectedSlackFileDirectoryItem.actionLabel}
                  </button>
                </>
              ) : (
                <p>此频道还没有可展示的文件或文档。</p>
              )}
            </aside>
          )}
        </div>
        {slackFilesStatus && (
          <p className="channel-files-directory-status" role="status">
            {slackFilesStatus}
          </p>
        )}
      </section>
    );
  };

  const renderSlackFilesDialogs = () => (
    <>
      {isSlackFolderCreateOpen ? (
        <div className="channel-side-panel-modal-backdrop" role="presentation">
          <form
            aria-label="新建文件夹"
            aria-modal="true"
            className="channel-side-panel-modal"
            onSubmit={(event) => {
              event.preventDefault();
              handleCreateSlackFolder();
            }}
            role="dialog"
          >
            <div className="channel-side-panel-modal-header">
              <div>
                <span>频道资料</span>
                <h2>新建文件夹</h2>
              </div>
              <button
                aria-label="关闭 新建文件夹"
                className="channel-side-panel-modal-close"
                onClick={() => setIsSlackFolderCreateOpen(false)}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            <label className="invite-field">
              <span>文件夹名称</span>
              <input
                aria-label="文件夹名称"
                onChange={(event) => setSlackFolderNameDraft(event.target.value)}
                placeholder="例如：预算材料"
                value={slackFolderNameDraft}
              />
            </label>
            <label className="invite-field">
              <span>说明</span>
              <input
                aria-label="文件夹说明"
                onChange={(event) => setSlackFolderDetailDraft(event.target.value)}
                placeholder="例如：预算委员会沟通资料与 ROI 证明链"
                value={slackFolderDetailDraft}
              />
            </label>
            <div className="package-actions">
              <button className="primary-action" disabled={!slackFolderNameDraft.trim()} type="submit">
                创建文件夹
              </button>
              <button className="ghost-action" onClick={() => setIsSlackFolderCreateOpen(false)} type="button">
                取消
              </button>
            </div>
          </form>
        </div>
      ) : null}
      {isSlackLinkModalOpen ? (
        <div className="channel-side-panel-modal-backdrop" role="presentation">
          <form
            aria-label="添加链接到文件夹"
            aria-modal="true"
            className="channel-side-panel-modal"
            onSubmit={(event) => {
              event.preventDefault();
              handleAddSlackLinkToFolder();
            }}
            role="dialog"
          >
            <div className="channel-side-panel-modal-header">
              <div>
                <span>当前文件夹</span>
                <h2>添加链接</h2>
              </div>
              <button
                aria-label="关闭 添加链接到文件夹"
                className="channel-side-panel-modal-close"
                onClick={() => setIsSlackLinkModalOpen(false)}
                type="button"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            <label className="invite-field">
              <span>显示名称</span>
              <input
                aria-label="链接显示名称"
                onChange={(event) => setSlackLinkTitleDraft(event.target.value)}
                placeholder="例如：预算委员会 ROI 佐证"
                value={slackLinkTitleDraft}
              />
            </label>
            <label className="invite-field">
              <span>URL</span>
              <input
                aria-label="链接地址"
                onChange={(event) => setSlackLinkUrlDraft(event.target.value)}
                placeholder="https://example.com/roi"
                value={slackLinkUrlDraft}
              />
            </label>
            <div className="package-actions">
              <button className="primary-action" disabled={!slackLinkUrlDraft.trim()} type="submit">
                添加链接
              </button>
              <button className="ghost-action" onClick={() => setIsSlackLinkModalOpen(false)} type="button">
                取消
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );

  return (
    <section
      className={isToolFullscreenTab ? 'channel-workspace-shell tool-fullscreen' : 'channel-workspace-shell'}
      aria-label={`${channelDisplayName} 频道工作区`}
    >
      <div
        className={[
          'channel-workspace',
          isChannelSidePanelVisible ? 'with-side-panel' : undefined,
          isToolFullscreenTab ? 'tool-fullscreen' : undefined,
          isSlackFilesWorkspaceFocus ? 'files-focus' : undefined,
          isSlackDetailPanelOpen && !isToolFullscreenTab && !isSlackFilesWorkspaceFocus ? 'with-slack-detail' : undefined,
        ]
          .filter(Boolean)
          .join(' ')}
      >
      <div className="channel-main" data-theme={isChannelDarkActive ? 'dark' : undefined}>
        {isSlackFilesWorkspaceFocus ? (
          renderSlackFilesWorkspaceHeader()
        ) : (
          <ChannelHeaderPanel
            channelDisplayName={channelHeaderDisplayName}
            memberDirectory={channelMemberDirectory}
            tabs={
              showTabbar ? (
                <ChannelWorkspaceTabs
                  activeTab={activeTab}
                  activeToolDraft={activeToolDraft}
                  activeLifecycleStage={activeLifecycleStage}
                  embedded
                  smartLinks={workspace.smartLinks}
                  workspace={workspace}
                  onCreateCanvas={handleCreateCanvasFromToolbar}
                  onCreateList={handleCreateListFromToolbar}
                  onOpenToolDraft={handleOpenChannelToolDraft}
                  onSelectTab={handleSelectChannelWorkspaceTab}
                />
              ) : undefined
            }
            extraActions={
              !isToolFullscreenTab
                ? renderChannelQuickActions(isProjectPriorityView ? '项目优先级快捷操作' : 'Slack 式频道操作')
                : undefined
            }
            workspace={workspace}
            onAddAiRole={onAddAiRole}
            onCreateHuddleNote={onCreateHuddleNote}
            onOpenChannelDetails={() => setIsSlackDetailPanelOpen(true)}
            onOpenFilesDirectory={() => {
              handleSelectChannelWorkspaceTab('discussion');
              openSlackFilesPanel('all');
              setSlackFilesStatus('已打开频道文件目录。');
            }}
            onOpenNotifications={() => setIsNotificationMenuOpen(true)}
            onOpenProjectManagementPriority={
              isMappedProjectChannel ? onOpenProjectManagementPriority : undefined
            }
            onInviteMember={onInviteMember}
            onSelectChannelTool={(tab) => handleSelectChannelWorkspaceTab(tab)}
          />
        )}

        {activeTab === 'dashboard' ? (
          projectDashboardModel ? (
            <div className="project-dashboard-main-scroll">
              <ProjectDashboard
                model={projectDashboardModel}
                permission={resolveProjectDashboardEditPermissionFromPolicy(
                  governancePolicy,
                  currentActorId,
                  channelMembersById.get(currentActorId),
                )}
                onPersistOverride={async (changeLabel) => {
                  // 保存写审计事件（谁、在哪个项目、改了哪一块、何时），再把覆盖层 patch 到后端快照。
                  const member = channelMembersById.get(currentActorId);
                  const auditEvent = buildProjectDashboardSaveAuditEvent({
                    actorId: currentActorId,
                    actorName: member?.name ?? currentActorLabel,
                    projectId: projectDashboardModel.projectId,
                    projectTitle: projectDashboardModel.title,
                    channelId: workspace.channel.id,
                    changeLabel,
                    timestamp: new Date().toISOString(),
                  });
                  // 先更新前端审计状态（实时反映在 AI 事件面板），再把审计事件与覆盖层落库。
                  onAppendAuditEvent?.(auditEvent);
                  try {
                    // 审计事件走 appendAuditEvent（按 id 去重、并入快照 auditEvents），
                    // 覆盖层走 patchSnapshot；两者顺序 await，避免整快照读改写互相覆盖。
                    await cognitiveOsApi.appendAuditEvent(auditEvent);
                    await cognitiveOsApi.patchSnapshot({
                      projectDashboardOverrides: getAllProjectDashboardOverrides(),
                    });
                    return true;
                  } catch {
                    return false;
                  }
                }}
                onOpenRelation={
                  isMappedProjectChannel && onOpenProjectManagementPriority
                    ? (relationKey) => {
                        // 关联卡按 key 深链到项目管理频道对应场景，并聚焦当前项目：
                        // 战役→战略拆解、成效盘→项目跟进、健康→执行监控、复盘→复盘管理。
                        const scenarioByRelation: Partial<Record<string, ProjectManagementScenarioKey>> = {
                          bet: 'strategy',
                          analysis: 'handoff',
                          monitoring: 'monitoring',
                          learning: 'learning',
                        };
                        onOpenProjectManagementPriority();
                        const scenario = scenarioByRelation[relationKey];
                        if (scenario) {
                          handleProjectManagementScenarioChange(scenario);
                        }
                        handleProjectManagementSelectedProjectIdChange(projectDashboardModel.projectId);
                      }
                    : undefined
                }
              />
            </div>
          ) : (
            <div className="channel-main-loading">此频道暂无项目仪表盘数据。</div>
          )
        ) : activeTab === 'workbench' ? (
          <ChannelWorkbenchOverview
            model={channelWorkbenchModel}
            onCreateCanvas={() => {
              const canvasId = onCreateCanvas();
              if (canvasId) {
                onOpenCanvasArtifact(canvasId);
                return;
              }

              onSelectTab('canvas');
            }}
            onCreateHuddleNote={() => {
              onCreateHuddleNote();
            }}
            onCreateList={() => {
              const listId = onCreateList();
              if (listId) {
                handleOpenListFromWorkbench(listId);
                return;
              }

              onSelectTab('lists');
            }}
            onOpenCanvas={onOpenCanvasArtifact}
            onOpenDiscussion={() => onSelectTab('discussion')}
            onOpenList={handleOpenListFromWorkbench}
            onOpenWorkflow={handleOpenWorkflowFromWorkbench}
          />
        ) : activeTab === 'priority' ? (
          <Suspense fallback={<div className="channel-main-loading">正在加载项目优先级...</div>}>
            <ProjectPriorityWorkbench
              activeScenario={isProjectGovernanceChannel ? activeProjectManagementScenario : undefined}
              channelId={workspace.channel.id}
              channelName={channelDisplayName}
              showScenarioTabs={!isProjectGovernanceChannel}
              onScenarioChange={isProjectGovernanceChannel ? handleProjectManagementScenarioChange : undefined}
              selectedProjectId={isProjectGovernanceChannel ? activeProjectManagementSelectedProjectId : undefined}
              onSelectedProjectIdChange={
                isProjectGovernanceChannel ? handleProjectManagementSelectedProjectIdChange : undefined
              }
              onDraftProjectPriorityAnnouncement={handleDraftProjectPriorityAnnouncement}
              onDraftProjectTrackingSync={handleDraftProjectTrackingSync}
              onDraftProjectRetrospectiveNote={handleDraftProjectRetrospectiveNote}
              onDraftProjectKnowledgeProposal={handleDraftProjectKnowledgeProposal}
              onDraftProjectKnowledgeProposalFollowUp={handleDraftProjectKnowledgeProposalFollowUp}
              onDraftProjectEffectRecapFollowUp={handleDraftProjectEffectRecapFollowUp}
              onDraftProjectKnowledgeReturnFollowUp={handleDraftProjectKnowledgeReturnFollowUp}
              onDraftProjectLearningArchive={handleDraftProjectLearningArchive}
              onDraftProjectLearningArchiveFollowUp={handleDraftProjectLearningArchiveFollowUp}
              onDraftOntoCoreReturnRequest={handleDraftOntoCoreReturnRequest}
              onOpenInitiationReviewDiscussion={handleOpenInitiationReviewDiscussion}
              onOpenProjectChannel={onOpenProjectChannel}
              onRecordSubmittedInitiationDecision={handleRecordSubmittedInitiationDecision}
              onCastReviewVote={onCastInitiationReviewVote}
              submittedInitiationReviewSignals={projectInitiationReviewSignals}
              onUpsertSubmittedInitiation={onUpsertProjectInitiationSnapshot}
              projectChannelListItems={projectChannelListItems}
              projectChannelLists={projectChannelLists}
              submittedInitiations={projectInitiationSnapshots}
              selectedModelId={projectPriorityModelId}
              onSelectedModelIdChange={onProjectPriorityModelChange}
              strategyLiveOpportunities={strategyLiveOpportunities}
              strategyLiveIdeas={strategyLiveIdeas}
              allChannelMessages={allChannelMessages}
              scenarioAdviceApi={documentAgentApi}
              businessContext={documentAgentBusinessContext}
            />
          </Suspense>
        ) : activeTab === 'governance' ? (
          <div className="channel-governance-main">
            <ChannelGovernancePanel
              policy={governancePolicy}
              projectPriorityModelId={workspace.channel.type === '项目型' ? projectPriorityModelId : undefined}
              onProjectPriorityModelChange={
                workspace.channel.type === '项目型' ? onProjectPriorityModelChange : undefined
              }
            />
          </div>
        ) : activeTab === 'canvas' && isDocmostDocsEnabled() ? (
          // SignalHub × Docmost 融合 · DF-B：feature flag 打开时，频道文档正文换成
          // 嵌入的真 Docmost 协同编辑器（外壳/其余 tab 不变）。
          <DocmostChannelDocumentSurface
            channelId={workspace.channel.id}
            channelName={workspace.channel.name}
            isProjectChannel={workspace.channel.type === '项目型'}
            projectTitle={workspace.channel.name}
            onSubmitInitiation={handleSubmitProjectInitiationFromCanvas}
            onAskAgent={handleAskAgentFromDocument}
            onResolveOntoCoreRefs={onResolveOntoCoreRefs}
            legacyCanvasBlocks={workspace.canvasBlocks}
          />
        ) : activeTab === 'canvas' ? (
          <ChannelCanvasSurface
            businessContext={documentAgentBusinessContext}
            documentAgentApi={documentAgentApi}
            documentWidth={documentCanvasWidth}
            focusBlockId={pendingCanvasFocusBlockId}
            focusCanvasId={pendingCanvasFocusCanvasId}
            managedAgents={managedAgents}
            offlineSync={documentOfflineSync}
            workspace={workspace}
            onToggleDocumentWidth={onToggleDocumentCanvasWidth}
            onCreateCanvas={onCreateCanvas}
            onCreateBlock={onCreateCanvasBlock}
            onCreateCanvasFromTemplate={onCreateCanvasFromTemplate}
            onCreateList={(options) => onCreateList(options)}
            onCreateListItem={(listId) => onCreateListItem(listId, { preserveActiveTab: true })}
            onCopyCanvas={onCopyCanvas}
            onDeleteCanvas={onDeleteCanvas}
            onDeleteBlock={onDeleteCanvasBlock}
            onExecuteCanvasActionPacketDownstream={onExecuteCanvasActionPacketDownstream}
            onFocusBlockSettled={onCanvasBlockFocusSettled}
            onFocusCanvasSettled={onCanvasFocusSettled}
            onRecordCanvasActionPacketDecision={onRecordCanvasActionPacketDecision}
            onRecordCanvasAgentDraftApplied={onRecordCanvasAgentDraftApplied}
            onRecordCanvasExported={onRecordCanvasExported}
            onRecordCanvasRecent={onRecordCanvasRecent}
            onResolveOntoCoreRefs={onResolveOntoCoreRefs}
            onToggleCanvasDefault={onToggleCanvasDefault}
            onToggleCanvasFavorite={onToggleCanvasFavorite}
            onToggleCanvasPin={onToggleCanvasPin}
            onSubmitProjectInitiation={handleSubmitProjectInitiationFromCanvas}
            onUpdateBlock={onUpdateCanvasBlock}
            onUpdateCanvas={onUpdateCanvas}
            onUpdateList={onUpdateList}
            onUpdateListItem={onUpdateListItem}
          />
        ) : activeTab === 'lists' ? (
          <ChannelListsSurface
            focusListId={pendingListFocusListId ?? localPendingListFocusListId}
            focusItemId={pendingListFocusItemId}
            workspace={workspace}
            onCreateList={onCreateList}
            onCreateItem={onCreateListItem}
            onDeleteItem={onDeleteListItem}
            onFocusListSettled={handleListFocusListSettled}
            onFocusItemSettled={onListFocusSettled}
            onUpdateList={onUpdateList}
            onUpdateItem={onUpdateListItem}
          />
        ) : activeTab === 'calendar' ? (
          <ProjectChannelCalendar
            channelId={workspace.channel.id}
            channelName={channelDisplayName}
            lists={workspace.lists}
            listItems={workspace.listItems}
          />
        ) : isFolderToolActive ? (
          <>
            {isSlackFilesPanelVisible ? renderSlackFilesDirectoryPanel({ workspaceScene: false }) : null}
            {renderSlackFilesDialogs()}
          </>
        ) : isSlackFilesWorkspaceFocus ? (
          <>
            {isSlackFilesPanelVisible ? renderSlackFilesDirectoryPanel({ workspaceScene: true }) : null}
            {renderSlackFilesDialogs()}
          </>
        ) : (
          <>
            {isSlackFilesPanelVisible ? renderSlackFilesDirectoryPanel({ workspaceScene: false }) : null}
            {renderSlackFilesDialogs()}

            <div className="message-stream im-stream">
              {channelStreamMessages.map((message) => {
                const isSignalLinked = signalLinkedChannelMessageIds.has(message.id);
                const linkedListIds = listIdsByMessageId.get(message.id) ?? new Set<string>();
                const experimentListLinkCount = linkedListIds.size;
                const isMessageInAllLists =
                  activeLists.length > 0 && activeLists.every((list) => linkedListIds.has(list.id));
                const threadReplyCount = threadReplyCountsByRootMessageId.get(message.id) ?? 0;
                const threadPreviewReplies = threadRepliesByRootMessageId.get(message.id) ?? [];
                const messageThread = threadsByRootMessageId.get(message.id);
                const blockLinkPreviews = buildChannelMessageBlockLinkPreviews({
                  blocks: workspace.canvasBlocks,
                  canvases: workspace.canvases,
                  channel: workspace.channel,
                  content: message.content,
                });

                return (
                  <ChannelMessageBubble
                    blockLinkPreviews={blockLinkPreviews}
                    currentActorId={currentActorId}
                    experimentListLinkCount={experimentListLinkCount}
                    isExperimentItemCreated={isMessageInAllLists}
                    isLinkCopied={copiedMessageId === message.id}
                    isLinkedMessage={linkedMessageId === message.id}
                    isMarkedForLater={message.laterByUserIds?.includes(currentActorId) ?? false}
                    isSaved={message.savedByUserIds?.includes(currentActorId) ?? false}
                    isSignalMarked={isSignalLinked}
                    isThreadFollowed={messageThread?.followerIds.includes(currentActorId) ?? false}
                    isThreadUnread={unreadThreadRootMessageIds.has(message.id)}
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
                    onCopyLink={() => handleCopyMessageLink(message)}
                    onDelete={
                      message.authorId === currentActorId ? () => onDeleteMessage(message) : undefined
                    }
                    onEdit={
                      message.authorId === currentActorId ? (content) => onEditMessage(message, content) : undefined
                    }
                    onEvaluateAgentOutput={(payload) => onEvaluateAgentOutput(message, payload)}
                    onOpenBlockLinkPreview={handleOpenBlockLinkPreview}
                    onMarkSignal={() => onMarkMessageAsSignal(message)}
                    onOpenSummary={() => setActiveSmartLink('summary')}
                    onPin={() => handlePinMessage(message)}
                    onRecommendAgent={(agentId) => onRecommendAgent(message, agentId)}
                    onReply={() => setReplyToMessageId(message.id)}
                    onSubmitHumanInput={onSubmitAgentHubHumanInput}
                    onSuggestAgentImprovement={(payload) => onSuggestAgentImprovement(message, payload)}
                    onTriggerAgentHubMessageShortcut={
                      workspace.channel.id === 'channel-sales' && onTriggerAgentHubMessageShortcut
                        ? (prompt) => onTriggerAgentHubMessageShortcut(message, prompt)
                        : undefined
                    }
                    onToggleLater={() => onToggleMessageLater(message)}
                    onVotePoll={(optionId) => onVoteMessagePoll(message, optionId)}
                    onToggleReaction={(reactionKey) => onToggleMessageReaction(message, reactionKey)}
                    onToggleSaved={() => onToggleMessageSaved(message)}
                    onToggleThreadFollow={messageThread ? () => onToggleThreadFollow(messageThread.id) : undefined}
                    onOpenThreadSummary={threadReplyCount > 0 ? () => handleOpenThread(message) : undefined}
                    threadFollowerCount={messageThread?.followerIds.length}
                    threadPreviewReplies={threadPreviewReplies}
                    threadReplyCount={threadReplyCount}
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
                  {activeCanvases.some((canvas) => isProjectBrdCanvas(canvas)) && (
                    <div className="channel-brd-section-writer">
                      <p>或折叠进项目 BRD 的某个固定段落（内容会被立项抽取识别）。</p>
                      <label className="channel-brd-section-writer-field">
                        <span>BRD 段落</span>
                        <select
                          aria-label="选择 BRD 段落"
                          onChange={(event) =>
                            setDocumentInsertionBrdSectionKey(event.target.value as ProjectBrdSectionKey)
                          }
                          value={documentInsertionBrdSectionKey}
                        >
                          {fixedProjectBrdSections.map((section) => (
                            <option key={section.key} value={section.key}>
                              {section.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="channel-list-picker-options">
                        {activeCanvases
                          .filter((canvas) => isProjectBrdCanvas(canvas))
                          .map((canvas) => {
                            const canvasTitle = formatChannelDocumentTitle(canvas.title);
                            const sectionTitle =
                              fixedProjectBrdSections.find(
                                (section) => section.key === documentInsertionBrdSectionKey,
                              )?.title ?? '';

                            return (
                              <button
                                aria-label={`写入 BRD 段落 ${sectionTitle}：${canvasTitle}`}
                                key={`brd-${canvas.id}`}
                                onClick={() => {
                                  onCreateBrdSectionBlockFromMessage(
                                    documentInsertionMessage,
                                    canvas.id,
                                    documentInsertionBrdSectionKey,
                                  );
                                  setDocumentInsertionMessageId(undefined);
                                }}
                                type="button"
                              >
                                <span>写入「{sectionTitle}」到 {canvasTitle}</span>
                                <small>BRD</small>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}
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

            {documentInsertionThread && documentInsertionThreadRootMessage && (
              <div className="slack-list-confirmation-layer">
                <div
                  aria-label={`选择文档：线程：${documentInsertionThreadRootMessage.content}`}
                  aria-modal="true"
                  className="slack-list-confirmation-dialog channel-list-picker-dialog"
                  role="dialog"
                >
                  <h4>写入哪个文档？</h4>
                  <p>选择一个当前频道内的文档，新内容块会带上这条线程的来源引用。</p>
                  <div className="channel-list-picker-options">
                    {activeCanvases.map((canvas) => {
                      const existingCanvasIds = canvasIdsByThreadId.get(documentInsertionThread.id) ?? new Set<string>();
                      const alreadyAdded = existingCanvasIds.has(canvas.id);
                      const canvasBlockCount = workspace.canvasBlocks.filter((block) => block.canvasId === canvas.id).length;
                      const canvasTitle = formatChannelDocumentTitle(canvas.title);

                      return (
                        <button
                          aria-label={alreadyAdded ? `已写入 ${canvasTitle}` : `写入 ${canvasTitle}`}
                          disabled={alreadyAdded}
                          key={canvas.id}
                          onClick={() => {
                            onCreateCanvasBlockFromThread(
                              documentInsertionThread,
                              documentInsertionThreadRootMessage,
                              documentInsertionThreadReplies,
                              canvas.id,
                            );
                            setDocumentInsertionThreadRootMessageId(undefined);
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
                      onClick={() => setDocumentInsertionThreadRootMessageId(undefined)}
                      type="button"
                    >
                      取消
                    </button>
                  </div>
                </div>
              </div>
            )}

            {listInsertionThread && listInsertionThreadRootMessage && (
              <div className="slack-list-confirmation-layer">
                <div
                  aria-label={`选择 List：线程：${listInsertionThreadRootMessage.content}`}
                  aria-modal="true"
                  className="slack-list-confirmation-dialog channel-list-picker-dialog"
                  role="dialog"
                >
                  <h4>添加到哪个 List？</h4>
                  <p>选择一个当前频道内的 List，新条目会带上这条线程的来源引用。</p>
                  <div className="channel-list-picker-options">
                    {activeLists.map((list) => {
                      const existingListIds = listIdsByThreadId.get(listInsertionThread.id) ?? new Set<string>();
                      const alreadyAdded = existingListIds.has(list.id);
                      const listItemCount = workspace.listItems.filter((item) => item.listId === list.id).length;
                      const listTitle = list.title.trim() || '未命名表格';

                      return (
                        <button
                          aria-label={alreadyAdded ? `已加入 ${listTitle}` : `加入 ${listTitle}`}
                          disabled={alreadyAdded}
                          key={list.id}
                          onClick={() => {
                            onCreateExperimentListItemFromThread(
                              listInsertionThread,
                              listInsertionThreadRootMessage,
                              listInsertionThreadReplies,
                              list.id,
                            );
                            setListInsertionThreadRootMessageId(undefined);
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
                      onClick={() => setListInsertionThreadRootMessageId(undefined)}
                      type="button"
                    >
                      取消
                    </button>
                  </div>
                </div>
              </div>
            )}

            <ChannelThreadDrawer
              blockLinkPreviewsByMessageId={activeThreadBlockLinkPreviewsByMessageId}
              canSendReply={canSendThreadReply}
              replies={activeThreadReplies}
              relatedArtifacts={activeThreadRelatedArtifacts}
              replyDraft={threadReplyDraft}
              rootMessage={activeThreadRootMessage}
              summary={activeThreadSummary}
              thread={activeThread}
              currentActorId={currentActorId}
              readByLabels={selectThreadReadByUserIds(activeThread, currentActorId).map(
                (userId) => channelMembersById.get(userId)?.name ?? userId,
              )}
              onClose={handleCloseThread}
              onGenerateSummary={
                activeThreadRootMessage ? () => setThreadSummaryRootMessageId(activeThreadRootMessage.id) : undefined
              }
              onCreateCanvasBlock={
                activeThread && activeCanvases.length > 0
                  ? () => setDocumentInsertionThreadRootMessageId(activeThread.rootMessageId)
                  : undefined
              }
              onCreateListItem={
                activeThread && activeLists.length > 0
                  ? () => setListInsertionThreadRootMessageId(activeThread.rootMessageId)
                  : undefined
              }
              onMarkOpportunity={
                activeThread && activeThreadRootMessage
                  ? () => onMarkThreadAsSignal(activeThread, activeThreadRootMessage, activeThreadReplies)
                  : undefined
              }
              onOpenBlockLinkPreview={handleOpenBlockLinkPreview}
              onReplyDraftChange={setThreadReplyDraft}
              onSubmit={handleThreadReplySubmit}
              onToggleFollow={activeThread ? () => onToggleThreadFollow(activeThread.id) : undefined}
            />

            <section className="channel-discussion-panel" aria-label="频道讨论">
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
              ref={composerFormRef}
              onSubmit={(event) => {
                event.preventDefault();
                handleSubmit();
              }}
            >
              {typingIndicatorText && (
                <div className="composer-typing-indicator" role="status" aria-live="polite">
                  <span className="composer-typing-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  {typingIndicatorText}
                </div>
              )}
              {replyToMessage && (
                <div
                  className={`composer-reply-preview${isAgentHubFollowUpReply ? ' agenthub-followup' : ''}`}
                  role="note"
                  aria-label={isAgentHubFollowUpReply ? '当前 AgentHub 追问' : '当前引用消息'}
                >
                  <div className="composer-reply-preview-copy">
                    {isAgentHubFollowUpReply ? (
                      <>
                        <div className="composer-reply-preview-heading">
                          <Badge tone="accent">AgentHub 追问</Badge>
                          <strong>回复 {replyToMessage.authorName}</strong>
                        </div>
                        <span className="composer-agenthub-followup-hint">发送后会触发 AgentHub 下一轮执行</span>
                      </>
                    ) : (
                      <strong>正在引用 {replyToMessage.authorName}</strong>
                    )}
                    <span className="composer-reply-preview-content">{replyToMessage.content}</span>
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
              {pendingAttachments.length > 0 && (
                <div aria-label="已选附件" className="composer-attachments" role="status">
                  {pendingAttachments.map((attachment) => (
                    <span className="composer-attachment-chip" key={attachment.id ?? attachment.name}>
                      <FileText size={14} aria-hidden="true" />
                      <span>{attachment.name}</span>
                      <button
                        aria-label={`移除附件：${attachment.name}`}
                        className="composer-attachment-remove"
                        onClick={() =>
                          setPendingAttachments((current) =>
                            current.filter((candidate) => candidate.id !== attachment.id),
                          )
                        }
                        type="button"
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              {scheduledComposerDrafts.length > 0 && (
                <section className="composer-scheduled-drafts" aria-label="已安排消息">
                  <div className="composer-scheduled-drafts-heading">
                    <CalendarClock size={15} aria-hidden="true" />
                    <strong>已安排消息</strong>
                    <span>{scheduledComposerDrafts.length}</span>
                  </div>
                  <div className="composer-scheduled-draft-list">
                    {scheduledComposerDrafts.map((scheduledDraft) => (
                      <article className="composer-scheduled-draft" key={scheduledDraft.id}>
                        <div>
                          <strong>{scheduledDraft.content}</strong>
                          <small>
                            {scheduledDraft.scheduledForLabel}
                            {scheduledDraft.attachmentCount > 0 ? ` · ${scheduledDraft.attachmentCount} 个附件` : ''}
                          </small>
                        </div>
                        <button
                          aria-label={`取消安排：${scheduledDraft.content}`}
                          className="ghost-action compact-action"
                          onClick={() =>
                            setScheduledComposerDrafts((current) =>
                              current.filter((candidate) => candidate.id !== scheduledDraft.id),
                            )
                          }
                          type="button"
                        >
                          取消安排
                        </button>
                      </article>
                    ))}
                  </div>
                </section>
              )}
              {draftSourceLabel && (
                <div className="composer-source-preview" role="note" aria-label="频道草稿来源">
                  <MessageSquareText size={15} aria-hidden="true" />
                  <div>
                    <span>来自</span>
                    <strong>{draftSourceLabel}</strong>
                    <small>
                      {draftSourceRefs.length > 0 ? `引用 ${draftSourceRefs.length} 个来源` : '无来源引用'}
                    </small>
                  </div>
                  <button
                    aria-label="移除草稿来源"
                    className="icon-button composer-source-dismiss"
                    onClick={() => {
                      setDraftPoll(undefined);
                      setDraftSourceLabel(undefined);
                      setDraftSourceRefs([]);
                    }}
                    type="button"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
              {selectedComposerShortcut && (
                <div className="composer-shortcut-preview" role="status" aria-label="消息快捷组件预览">
                  <span className="composer-shortcut-icon">
                    <selectedComposerShortcut.icon size={16} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>{selectedComposerShortcut.label}</strong>
                    <p>{selectedComposerShortcut.description}</p>
                  </div>
                  <button
                    aria-label="移除消息快捷组件预览"
                    className="icon-button composer-shortcut-dismiss"
                    onClick={() => {
                      setSelectedComposerShortcutId(undefined);
                      setSelectedWorkflowShortcutTemplateId(undefined);
                    }}
                    type="button"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
              {isWorkflowComposerShortcut && (
                <section className="composer-shortcut-config" aria-label="消息工作流程模板选择">
                  <div className="composer-shortcut-config-heading">
                    <strong>选择工作流程模板</strong>
                    <span>{selectedWorkflowShortcutTemplate?.label ?? '请选择一个模板'}</span>
                  </div>
                  <div className="composer-shortcut-template-grid">
                    {workflowTemplates.map((template) => (
                      <button
                        aria-label={`选择模板：${template.label}`}
                        className={selectedWorkflowShortcutTemplate?.id === template.id ? 'active' : undefined}
                        key={template.id}
                        onClick={() => setSelectedWorkflowShortcutTemplateId(template.id)}
                        type="button"
                      >
                        <strong>{template.label}</strong>
                        <small>{template.description}</small>
                      </button>
                    ))}
                  </div>
                </section>
              )}
              {isComposerLinkDialogOpen && (
                <div
                  aria-label="插入链接"
                  className="composer-link-dialog"
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      handleApplyComposerLink();
                    }
                  }}
                  role="dialog"
                >
                  <label>
                    <span>链接 URL</span>
                    <input
                      aria-label="链接 URL"
                      autoFocus
                      onChange={(event) => setComposerLinkUrl(event.target.value)}
                      placeholder="https://example.com"
                      type="text"
                      value={composerLinkUrl}
                    />
                  </label>
                  <div className="composer-link-dialog-actions">
                    <button
                      className="primary-action compact-action"
                      disabled={!composerLinkUrl.trim()}
                      onClick={handleApplyComposerLink}
                      type="button"
                    >
                      应用链接
                    </button>
                    <button className="ghost-action compact-action" onClick={handleCancelComposerLink} type="button">
                      取消
                    </button>
                  </div>
                </div>
              )}
              <div className="composer-shortcut-anchor">
                <div
                  ref={composerInputRef}
                  aria-label="频道消息输入"
                  aria-controls={shouldShowComposerShortcutMenu ? 'composer-shortcut-menu' : undefined}
                  aria-expanded={shouldShowComposerShortcutMenu}
                  aria-haspopup="menu"
                  aria-multiline="true"
                  className="composer-input composer-rich-input"
                  contentEditable
                  data-placeholder={composerInputPlaceholder}
                  onInput={handleComposerInput}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && event.ctrlKey) {
                      event.preventDefault();
                      handleSubmit();
                    }
                    if (event.key === 'Escape') {
                      setSelectedComposerShortcutId(undefined);
                      setSelectedWorkflowShortcutTemplateId(undefined);
                    }
                  }}
                  role="textbox"
                  suppressContentEditableWarning
                />
                {shouldShowComposerShortcutMenu && (
                  <div
                    aria-label="消息快捷组件"
                    className="composer-shortcut-menu"
                    id="composer-shortcut-menu"
                    role="menu"
                  >
                    <div className="composer-shortcut-menu-heading">
                      <strong>消息快捷组件</strong>
                      <span>输入 / 或 、 后选择一个组件或快捷动作</span>
                    </div>
                    <div className="composer-shortcut-menu-options">
                      {visibleComposerShortcutOptions.length > 0 ? (
                        visibleComposerShortcutOptions.map((option, index) => {
                          const Icon = option.icon;

                          return (
                            <button
                              aria-label={option.label}
                              className={index === 0 ? 'active' : undefined}
                              key={option.id}
                              onClick={() => handleSelectComposerShortcut(option.id)}
                              role="menuitem"
                              type="button"
                            >
                              <span className="composer-shortcut-icon">
                                <Icon size={16} aria-hidden="true" />
                              </span>
                              <span>
                                <strong>{option.label}</strong>
                                <small>{option.description}</small>
                              </span>
                            </button>
                          );
                        })
                      ) : (
                        <span className="composer-shortcut-empty">没有匹配的快捷组件</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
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
              {isComposerPopoverVisible && (
                <div
                  className={`composer-popover-layer ${composerPopoverLayout.placement}`}
                  style={composerPopoverStyle}
                >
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
                  {activeComposerToolPanel === 'emoji' && (
                    <section className="composer-slack-tool-panel compact" aria-label="选择表情">
                      <div className="composer-slack-tool-heading">
                        <strong>表情</strong>
                        <button aria-label="关闭表情面板" onClick={() => setActiveComposerToolPanel(null)} type="button">
                          <X size={14} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="composer-emoji-grid">
                        {composerEmojiOptions.map((emoji) => (
                          <button
                            aria-label={`插入表情 ${emoji}`}
                            key={emoji}
                            onClick={() => {
                              appendToDraftMessage(emoji);
                              setActiveComposerToolPanel(null);
                            }}
                            type="button"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                  {activeComposerToolPanel === 'mention' && (
                    <section className="composer-slack-tool-panel" aria-label="提及成员">
                      <div className="composer-slack-tool-heading">
                        <strong>提及成员</strong>
                        <button aria-label="关闭提及面板" onClick={() => setActiveComposerToolPanel(null)} type="button">
                          <X size={14} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="composer-mention-list">
                        {composerMentionOptions.map((mention) => (
                          <button
                            key={mention.id}
                            onClick={() => {
                              appendToDraftMessage(mention.label);
                              setActiveComposerToolPanel(null);
                            }}
                            type="button"
                          >
                            <span>{mention.label.slice(1, 2)}</span>
                            <strong>{mention.label}</strong>
                            <small>{mention.detail}</small>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                  {activeComposerToolPanel === 'shortcut' && (
                    <section className="composer-slack-tool-panel" aria-label="运行捷径">
                      <div className="composer-slack-tool-heading">
                        <strong>运行捷径</strong>
                        <button aria-label="关闭捷径面板" onClick={() => setActiveComposerToolPanel(null)} type="button">
                          <X size={14} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="composer-shortcut-menu-options embedded">
                        {composerShortcutOptions.map((option) => {
                          const Icon = option.icon;

                          return (
                            <button
                              aria-label={option.label}
                              key={option.id}
                              onClick={() => {
                                handleSelectComposerShortcut(option.id);
                                setActiveComposerToolPanel(null);
                              }}
                              type="button"
                            >
                              <span className="composer-shortcut-icon">
                                <Icon size={16} aria-hidden="true" />
                              </span>
                              <span>
                                <strong>{option.label}</strong>
                                <small>{option.description}</small>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  )}
                  {activeComposerToolPanel === 'send-later' && (
                    <SlackSendLaterPanel
                      canSchedule={canScheduleMessage}
                      onClose={() => setActiveComposerToolPanel(null)}
                      onSchedule={handleScheduleComposerDraft}
                    />
                  )}
                  {activeComposerToolPanel === 'add' && (
                    <SlackComposerAddMenuPanel
                      onClose={() => setActiveComposerToolPanel(null)}
                      onSelect={handleSelectComposerAddMenuAction}
                    />
                  )}
                </div>
              )}
              {(activeComposerToolPanel === 'video' || activeComposerToolPanel === 'audio') && (
                <SlackClipRecorderPanel
                  key={activeComposerToolPanel}
                  kind={activeComposerToolPanel}
                  onClose={() => setActiveComposerToolPanel(null)}
                  onInsert={(draftToken) => {
                    appendToDraftMessage(`\n${draftToken}`);
                    setActiveComposerToolPanel(null);
                  }}
                  screenSources={screenShareSources}
                />
              )}
              <div
                aria-label="Slack 式 Composer 操作栏"
                className="composer-action-bar"
                data-density="compact"
                role="toolbar"
              >
                <div className="composer-action-left" role="group" aria-label="Slack 式消息工具">
                  <button
                    aria-expanded={activeComposerToolPanel === 'add'}
                    aria-label="添加内容"
                    className={activeComposerToolPanel === 'add' ? 'active' : undefined}
                    data-composer-control="tool"
                    data-icon-only="true"
                    onClick={() => handleOpenComposerToolPanel('add')}
                    title="添加内容"
                    type="button"
                  >
                    <Plus size={15} aria-hidden="true" />
                  </button>
                  <button
                    aria-label={isComposerFormattingVisible ? '隐藏格式工具' : '显示格式工具'}
                    className={isComposerFormattingVisible ? 'active' : undefined}
                    data-composer-control="tool"
                    data-icon-only="true"
                    onClick={() => setIsComposerFormattingVisible((current) => !current)}
                    title={isComposerFormattingVisible ? '隐藏格式工具' : '显示格式工具'}
                    type="button"
                  >
                    <Menu size={15} aria-hidden="true" />
                  </button>
                  {/* 富文本格式按钮内联到同一行操作栏（与插入工具合并为一行，节省纵向空间）；仍可用左侧 ☰ 收起。 */}
                  {isComposerFormattingVisible
                    ? composerFormatOptions.map((option) => {
                        const Icon = option.icon;

                        return (
                          <button
                            aria-pressed={activeComposerFormats.includes(option.id)}
                            className={
                              activeComposerFormats.includes(option.id)
                                ? 'composer-inline-format active'
                                : 'composer-inline-format'
                            }
                            key={option.id}
                            onClick={() => handleApplyComposerFormat(option.id)}
                            onMouseDown={(event) => event.preventDefault()}
                            aria-label={option.label}
                            title={option.label}
                            type="button"
                          >
                            <Icon size={15} aria-hidden="true" />
                          </button>
                        );
                      })
                    : null}
                  <button
                    aria-label="表情"
                    className={activeComposerToolPanel === 'emoji' ? 'active' : undefined}
                    data-composer-control="tool"
                    data-icon-only="true"
                    onClick={() => handleOpenComposerToolPanel('emoji')}
                    title="表情"
                    type="button"
                  >
                    <Smile size={15} aria-hidden="true" />
                  </button>
                  <button
                    aria-label="提及某个成员"
                    className={activeComposerToolPanel === 'mention' ? 'active' : undefined}
                    data-composer-control="tool"
                    data-icon-only="true"
                    onClick={() => handleOpenComposerToolPanel('mention')}
                    title="提及某个成员"
                    type="button"
                  >
                    <AtSign size={15} aria-hidden="true" />
                  </button>
                  <button
                    aria-label="录制视频片段"
                    className={activeComposerToolPanel === 'video' ? 'active' : undefined}
                    data-composer-control="tool"
                    data-icon-only="true"
                    onClick={() => handleOpenComposerToolPanel('video')}
                    title="录制视频片段"
                    type="button"
                  >
                    <Video size={15} aria-hidden="true" />
                  </button>
                  <button
                    aria-label="录制音频片段"
                    className={activeComposerToolPanel === 'audio' ? 'active' : undefined}
                    data-composer-control="tool"
                    data-icon-only="true"
                    onClick={() => handleOpenComposerToolPanel('audio')}
                    title="录制音频片段"
                    type="button"
                  >
                    <Mic size={15} aria-hidden="true" />
                  </button>
                  <button
                    aria-label="运行捷径"
                    className={activeComposerToolPanel === 'shortcut' ? 'active' : undefined}
                    data-composer-control="tool"
                    data-icon-only="true"
                    onClick={() => handleOpenComposerToolPanel('shortcut')}
                    title="运行捷径"
                    type="button"
                  >
                    <Workflow size={15} aria-hidden="true" />
                  </button>
                  <label
                    className="composer-attachment-button"
                    data-composer-control="tool"
                    data-icon-only="true"
                    title="添加附件"
                  >
                    <Paperclip size={15} aria-hidden="true" />
                    <input
                      aria-label="添加附件"
                      multiple
                      onChange={(event) => {
                        const files = Array.from(event.currentTarget.files ?? []);
                        if (files.length === 0) {
                          return;
                        }

                        setPendingAttachments((current) => [
                          ...current,
                          ...files.map((file, index) =>
                            fileToChannelMessageAttachmentInput(file, current.length + index),
                          ),
                        ]);
                        event.currentTarget.value = '';
                      }}
                      type="file"
                    />
                  </label>
                </div>
                <div className="composer-action-right" role="group" aria-label="消息发送控制">
                  <button className="primary-action" disabled={!canSend} type="submit">
                    {submitButtonLabel}
                    <Send size={15} aria-hidden="true" />
                  </button>
                  <button
                    aria-expanded={activeComposerToolPanel === 'send-later'}
                    aria-label="稍后安排"
                    className={
                      activeComposerToolPanel === 'send-later'
                        ? 'composer-schedule-button active'
                        : 'composer-schedule-button'
                    }
                    disabled={!canScheduleMessage}
                    onClick={() => handleOpenComposerToolPanel('send-later')}
                    title="稍后安排"
                    type="button"
                  >
                    <ChevronDown size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <span className="composer-status-hint">
                {draftMessageText.includes('@AI') ? 'AI 将介入，并打开每日洞察' : '输入 @AI 可请专家同事介入'}
              </span>
            </form>
          </>
        )}
      </div>

      {isChannelSidePanelVisible && (
        <aside className="channel-context" aria-label="频道上下文">
          <div className="channel-side-panel-header">
            <div>
              <span>频道侧栏</span>
              <strong>{channelSidePanelModeLabels[activeSidePanelMode]}</strong>
            </div>
            <button
              aria-label="关闭当前频道侧栏面板"
              className="icon-button"
              onClick={() => setIsChannelSidePanelOpen(false)}
              title="关闭当前频道侧栏面板"
              type="button"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
          <div className="channel-side-panel-tabs" role="toolbar" aria-label="频道侧栏模式">
            {availableSidePanelModes.map((mode) => (
              <button
                aria-pressed={activeSidePanelMode === mode}
                className={activeSidePanelMode === mode ? 'active' : undefined}
                key={mode}
                onClick={() => handleSelectSidePanelMode(mode)}
                type="button"
              >
                {channelSidePanelModeLabels[mode]}
              </button>
            ))}
          </div>
          <div className="channel-side-panel-body" ref={sidePanelBodyRef}>
            {activeSidePanelMode === 'groups' && activeTab === 'discussion' ? (
              <ChannelDiscussionGroupCards
                activeGroup={activeDiscussionGroup}
                activeGroupFocus={activeDiscussionGroup?.focus ?? discussionGroupFocusById.get(activeDiscussionGroup?.id ?? '')}
                activeGroupId={activeDiscussionGroupId}
                aiRoleKeys={discussionGroupAiRoleKeys}
                draft={activeDiscussionGroupDraft}
                groups={channelDiscussionGroups}
                messages={activeDiscussionGroupMessages}
                onAddAiRole={handleAddDiscussionGroupAiRole}
                onChangeDraft={handleChangeDiscussionGroupDraft}
                onCreateGroup={handleCreateDiscussionGroup}
                onGroupChange={setActiveDiscussionGroupId}
                onSubmitMessage={handleSubmitDiscussionGroupMessage}
              />
            ) : null}
            {activeSidePanelMode === 'people' && activeTab === 'discussion' ? (
              <ChannelParticipantsCard
                channelAiMode={workspace.channel.aiMode}
                governancePolicy={governancePolicy}
                participants={workspace.participants}
                onDecideInvitation={onDecideInvitation}
                onRemoveMember={onRemoveMember}
                onUpdateMemberRole={onUpdateMemberRole}
              />
            ) : null}
            {activeSidePanelMode === 'pins' ? <ChannelPinnedItemsCard pinnedItems={workspace.pinnedItems} /> : null}
            {activeSidePanelMode === 'context' ? (
              <ChannelContextPanel
                channel={workspace.channel}
                contextSignals={contextSignals}
                contextSnapshots={contextSnapshots}
              />
            ) : null}
            {activeSidePanelMode === 'overview' ? (
              <section className="channel-card channel-overview-card">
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
            ) : null}
          </div>
        </aside>
      )}

      {isSlackDetailPanelOpen && !isToolFullscreenTab && !isSlackFilesWorkspaceFocus && (
        <aside className="channel-slack-detail-panel" aria-label="Slack 式频道详情">
          <div className="channel-slack-detail-heading">
            <div>
              <span>频道详情</span>
              <h3>{channelDisplayName}</h3>
            </div>
            <button
              aria-label="关闭频道详情"
              className="icon-button"
              onClick={() => setIsSlackDetailPanelOpen(false)}
              type="button"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
          <div className="channel-slack-detail-summary">
            <strong>{workspace.messages.length}</strong>
            <span>消息</span>
            <strong>{activeCanvases.length}</strong>
            <span>画板</span>
            <strong>{activeLists.length}</strong>
            <span>List</span>
          </div>
          <div className="channel-slack-detail-tablist" role="tablist" aria-label="频道详情分栏">
            {slackDetailTabs.map((tab) => {
              const TabIcon = tab.icon;

              return (
                <button
                  aria-controls={`channel-slack-detail-${tab.id}`}
                  aria-selected={activeSlackDetailTab === tab.id}
                  className={activeSlackDetailTab === tab.id ? 'active' : undefined}
                  id={`channel-slack-detail-tab-${tab.id}`}
                  key={tab.id}
                  onClick={() => setActiveSlackDetailTab(tab.id)}
                  role="tab"
                  type="button"
                >
                  <TabIcon size={14} aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeSlackDetailTab === 'about' && (
            <section
              aria-labelledby="channel-slack-detail-tab-about"
              className="channel-slack-detail-tab-panel"
              id="channel-slack-detail-about"
              role="tabpanel"
              tabIndex={0}
            >
              <p className="channel-slack-detail-copy">
                SignalHub 仍保留频道信号、AI 协作和治理上下文。
              </p>
              <p className="channel-slack-detail-summary-copy">{workspace.channel.summary}</p>
              <dl className="channel-slack-detail-meta">
                <div>
                  <dt>频道类型</dt>
                  <dd>{workspace.channel.type}</dd>
                </div>
                <div>
                  <dt>当前状态</dt>
                  <dd>{workspace.channel.status}</dd>
                </div>
                <div>
                  <dt>AI 模式</dt>
                  <dd>{workspace.channel.aiMode}</dd>
                </div>
                <div>
                  <dt>可见性</dt>
                  <dd>{workspace.channel.visibility ?? 'public'}</dd>
                </div>
              </dl>
              <div className="channel-slack-detail-actions">
                <button onClick={() => onCreateCanvas()} type="button">
                  <PenLine size={15} aria-hidden="true" />
                  新建画板
                </button>
                <button onClick={() => onCreateList({ preserveActiveTab: true })} type="button">
                  <Table2 size={15} aria-hidden="true" />
                  新建 List
                </button>
                <button onClick={() => setIsChannelSearchOpen(true)} type="button">
                  <Search size={15} aria-hidden="true" />
                  搜索资料
                </button>
              </div>
            </section>
          )}

          {activeSlackDetailTab === 'members' && (
            <section
              aria-labelledby="channel-slack-detail-tab-members"
              className="channel-slack-detail-tab-panel"
              id="channel-slack-detail-members"
              role="tabpanel"
              tabIndex={0}
            >
              <p className="channel-slack-detail-copy">频道成员来自现有 SignalHub 参与人治理表。</p>
              <div className="channel-slack-detail-member-list" role="list">
                {slackDetailMembers.map((member) => (
                  <article key={member.id} role="listitem">
                    <span>{member.kind === 'ai' ? 'AI' : member.name.slice(0, 1)}</span>
                    <div>
                      <strong>{member.name}</strong>
                      <small>{member.role}</small>
                    </div>
                    <em>
                      {member.kind === 'ai' ? 'AI 角色' : '成员'} · {member.presence === 'online' ? '在线' : '离线'}
                      {member.isAdmin ? ' · 管理员' : ''}
                    </em>
                  </article>
                ))}
              </div>
            </section>
          )}

          {activeSlackDetailTab === 'tabs' && (
            <section
              aria-labelledby="channel-slack-detail-tab-tabs"
              className="channel-slack-detail-tab-panel"
              id="channel-slack-detail-tabs"
              role="tabpanel"
              tabIndex={0}
            >
              <p className="channel-slack-detail-copy">标签页复用现有频道工具，不新建 Slack-only 数据层。</p>
              <div className="channel-slack-detail-tool-grid">
                <button
                  onClick={() => {
                    onSelectTab('canvas');
                    if (activeCanvases[0]) {
                      onOpenCanvasArtifact(activeCanvases[0].id);
                    }
                  }}
                  type="button"
                >
                  <PenLine size={15} aria-hidden="true" />
                  <strong>打开 Canvas · {activeCanvases.length}</strong>
                  <small>保留文档、表格和 AI 协作记录。</small>
                </button>
                <button
                  onClick={() => {
                    onSelectTab('lists');
                    const firstListItem = activeLists[0]
                      ? workspace.listItems.find((item) => item.listId === activeLists[0].id)
                      : undefined;
                    if (firstListItem) {
                      onOpenListItemArtifact(firstListItem.id);
                    }
                  }}
                  type="button"
                >
                  <Table2 size={15} aria-hidden="true" />
                  <strong>打开 Lists · {activeLists.length}</strong>
                  <small>继续使用 SignalHub 的结构化跟踪表。</small>
                </button>
                <button
                  onClick={() => {
                    handleSelectChannelWorkspaceTab('discussion');
                    handleOpenChannelToolDraft('workflow');
                  }}
                  type="button"
                >
                  <Workflow size={15} aria-hidden="true" />
                  <strong>打开 Workflow</strong>
                  <small>进入独立工作流程构建器。</small>
                </button>
                <button
                  onClick={() => {
                    handleSelectChannelWorkspaceTab('discussion');
                    openSlackFilesPanel('all');
                  }}
                  type="button"
                >
                  <Folder size={15} aria-hidden="true" />
                  <strong>打开文件目录</strong>
                  <small>查看附件、链接、Canvas、Lists 和文件夹。</small>
                </button>
              </div>
            </section>
          )}

          {activeSlackDetailTab === 'integrations' && (
            <section
              aria-labelledby="channel-slack-detail-tab-integrations"
              className="channel-slack-detail-tab-panel"
              id="channel-slack-detail-integrations"
              role="tabpanel"
              tabIndex={0}
            >
              <p className="channel-slack-detail-copy">集成入口只展示 SignalHub 已拥有的安全连接。</p>
              <div className="channel-slack-detail-integration-list">
                <article>
                  <strong>Workflow 模板</strong>
                  <small>{workflowTemplates.length} 个模板可从频道消息或快捷入口排队。</small>
                </article>
                <article>
                  <strong>AI 专家同事</strong>
                  <small>{workspace.aiParticipants.length} 个 AI 角色可参与讨论、总结和证据整理。</small>
                </article>
                <article>
                  <strong>外部扫描器</strong>
                  <small>{externalScannerJobs.length} 个扫描任务沿治理入口进入频道信号。</small>
                </article>
              </div>
            </section>
          )}

          {activeSlackDetailTab === 'settings' && (
            <section
              aria-labelledby="channel-slack-detail-tab-settings"
              className="channel-slack-detail-tab-panel"
              id="channel-slack-detail-settings"
              role="tabpanel"
              tabIndex={0}
            >
              <p className="channel-slack-detail-copy">设置动作保留为可审计意图，不直接改写成员或权限。</p>
              <div className="channel-slack-detail-settings-list">
                <button onClick={() => setIsNotificationMenuOpen(true)} type="button">
                  <Bell size={15} aria-hidden="true" />
                  通知设置
                </button>
                <button onClick={() => setIsChannelSearchOpen(true)} type="button">
                  <Search size={15} aria-hidden="true" />
                  搜索频道资料
                </button>
                <button
                  onClick={() => {
                    onSelectTab('governance');
                    setActiveSmartLink('governance');
                  }}
                  type="button"
                >
                  <SlidersHorizontal size={15} aria-hidden="true" />
                  打开治理视图
                </button>
              </div>
            </section>
          )}
        </aside>
      )}
      </div>

      {isChannelSearchOpen && (
        <div className="channel-search-overlay" onClick={() => setIsChannelSearchOpen(false)} role="presentation">
          <div
            aria-label="频道搜索"
            aria-modal="true"
            className="channel-search-dialog"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className="channel-search-input-row">
              <Search size={18} aria-hidden="true" />
              <input
                aria-label="搜索当前频道"
                autoFocus
                onChange={(event) => setChannelSearchQuery(event.target.value)}
                placeholder={`搜索 ${channelDisplayName}`}
                value={channelSearchQuery}
              />
              <button aria-label="关闭频道搜索" onClick={() => setIsChannelSearchOpen(false)} type="button">
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="channel-search-results">
              <p>最近和建议</p>
              {channelSearchResults.length > 0 ? (
                channelSearchResults.map((result) => (
                  <button key={result.id} type="button">
                    <span>{result.type}</span>
                    <strong>{result.label}</strong>
                    <small>{result.detail}</small>
                  </button>
                ))
              ) : (
                <span className="channel-search-empty">没有匹配结果</span>
              )}
            </div>
          </div>
        </div>
      )}

      {isNotificationMenuOpen && (
        <SlackChannelNotificationMenu
          activeKeywords={channelNotificationKeywords}
          activePreferenceId={channelNotificationLevel}
          channelDisplayName={channelDisplayName}
          onClose={() => setIsNotificationMenuOpen(false)}
          onPreferenceChange={onUpdateChannelNotificationPreference}
        />
      )}
    </section>
  );
}
