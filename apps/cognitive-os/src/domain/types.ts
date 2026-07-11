export type ChannelType = '领域型' | '部门型' | '议题型' | '项目型' | '复盘型';
export type ChannelVisibility = 'public' | 'private' | 'restricted' | 'external';
export type ChannelRoomMode = 'standard' | 'announcement' | 'broadcast' | 'read_only' | 'encrypted_metadata_only';
export type ChannelDefaultWorkspaceTabKey =
  | 'workbench'
  | 'discussion'
  | 'summary'
  | 'canvas'
  | 'lists'
  | 'priority'
  | 'ideas'
  | 'validation'
  | 'package'
  | 'handoff'
  | 'workOrders'
  | 'review'
  | 'knowledge'
  | 'governance';
export type ChannelTemplateKind =
  | 'blank'
  | 'domain_knowledge'
  | 'opportunity_discovery'
  | 'idea_validation'
  | 'project_handoff'
  | 'post_launch_review'
  | 'external_customer_feedback'
  | 'incident_or_risk_review';
export type IdeaStatus =
  | 'Raw Idea'
  | 'Enriched Idea'
  | 'Researching'
  | 'Researched'
  | 'Needs Experiment'
  | 'Validated'
  | 'Project Candidate'
  | 'Project Draft Created'
  | 'Approved Project'
  | 'In Production'
  | 'Completed'
  | 'Archived'
  | 'Rejected';

export type RiskLevel = 'L0' | 'L1' | 'L2' | 'L3' | 'L4';
export type Priority = 'P0' | 'P1' | 'P2' | 'P3';
export type ActionStatus =
  | 'Suggested'
  | 'Approved'
  | 'Running'
  | 'Blocked'
  | 'NeedsHuman'
  | 'Completed'
  | 'Rejected'
  | 'Expired'
  | 'Archived';

export type ActionOriginType =
  | 'AgentArtifactQualityGate'
  | 'DailyDiff'
  | 'ValidationExperiment'
  | 'ResearchPlaybookTask'
  | 'LearningReview'
  | 'WorkflowTemplate'
  | 'Manual';

export interface ActionOrigin {
  type: ActionOriginType;
  label: string;
  sourceRefs: string[];
  channelId?: string;
  ideaId?: string;
  dossierId?: string;
  experimentId?: string;
  hypothesisId?: string;
  playbookId?: string;
  researchTaskId?: string;
  skillId?: string;
  artifactId?: string;
  runId?: string;
  qualityGate?: string;
}

export type AssumptionStatus =
  | 'unverified'
  | 'supported'
  | 'contradicted'
  | 'validated'
  | 'invalidated'
  | 'needs-experiment';

export interface Channel {
  id: string;
  name: string;
  type: ChannelType;
  status: 'Active' | 'Decision' | 'Execution' | 'Review' | 'Archived';
  aiMode: '观察' | '响应' | '协作' | '主持';
  members: number;
  summary: string;
  visibility?: ChannelVisibility;
  roomMode?: ChannelRoomMode;
  templateKind?: ChannelTemplateKind;
  sectionIds?: string[];
  externalOrgRefs?: string[];
  retentionPolicyId?: string;
  postingPolicy?: ChannelPostingPolicy;
  aiMemoryMode?: 'standard' | 'metadata_only' | 'no_long_term_memory' | 'ai_excluded';
  defaultWorkspaceTab?: ChannelDefaultWorkspaceTabKey;
}

export interface ChannelPostingPolicy {
  rootMessageAllowedRoleIds: string[];
  threadReplyAllowedRoleIds: string[];
  allowMemberReactions: boolean;
  allowMemberThreadCreation: boolean;
}

export interface ChannelSection {
  id: string;
  workspaceId: string;
  title: string;
  kind: 'attention' | 'channel_collection' | 'dm' | 'template' | 'custom';
  channelIds: string[];
  collapsedByUserIds: string[];
  order: number;
}

export interface ChannelThreadReadReceipt {
  actorId: string;
  readAt: string;
  threadId: string;
}

export type SignalHubNotificationDeliveryMode = 'digest' | 'immediate' | 'suppressed';
export type SignalHubNotificationDeliveryStatus = 'queued' | 'scheduled' | 'suppressed';
export type SignalHubNotificationDeliveryIntentStatus = 'queued' | 'scheduled';
export type SignalHubNotificationDeliveryReceiptStatus =
  | 'delivered'
  | 'queued'
  | 'scheduled'
  | 'suppressed';
export type SignalHubNotificationDeliverySuppressionReason = 'channel_muted' | 'mentions_only';

export interface SignalHubNotificationDeliveryIntent {
  id: string;
  channelId?: string;
  createdAt: string;
  deliveryItemId: string;
  deliveryMode: Exclude<SignalHubNotificationDeliveryMode, 'suppressed'>;
  idempotencyKey: string;
  inboxItemId: string;
  scheduledFor?: string;
  sourceRefs: string[];
  status: SignalHubNotificationDeliveryIntentStatus;
  title: string;
}

export interface SignalHubNotificationDeliveryReceipt {
  id: string;
  channelId?: string;
  deliveryItemId: string;
  deliveryMode: SignalHubNotificationDeliveryMode;
  idempotencyKey: string;
  inboxItemId: string;
  intentId?: string;
  reason?: SignalHubNotificationDeliverySuppressionReason;
  recordedAt: string;
  sourceRefs: string[];
  status: SignalHubNotificationDeliveryReceiptStatus;
}

export interface ChannelThread {
  id: string;
  channelId: string;
  rootMessageId: string;
  title?: string;
  participantIds: string[];
  followerIds: string[];
  replyCount: number;
  readReceiptsByUserId?: Record<string, ChannelThreadReadReceipt>;
  unreadByUserIds: string[];
  lastReplyAt?: string;
  status: 'active' | 'resolved' | 'archived';
  linkedSignalIds: string[];
  linkedIdeaIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ChannelDiscussion {
  id: string;
  parentChannelId: string;
  sourceRefs: string[];
  title: string;
  topic: string;
  sensitivity: 'public' | 'internal' | 'restricted' | 'sensitive';
  participantIds: string[];
  status: 'open' | 'decision_pending' | 'closed' | 'archived';
  outcome: 'none' | 'signal_cluster' | 'idea_candidate' | 'validation_plan' | 'project_package' | 'decision_record';
  linkedSignalIds: string[];
  linkedOpportunityIds: string[];
  linkedIdeaIds: string[];
  createdBy: string;
  createdAt: string;
  closedAt?: string;
}

export interface ChannelPinnedItem {
  id: string;
  channelId: string;
  sourceRef: string;
  label: string;
  kind: 'message' | 'thread' | 'discussion' | 'decision' | 'idea' | 'package' | 'review' | 'canvas';
  pinnedBy: string;
  pinnedAt: string;
}

export type ChannelCanvasPurpose =
  | 'opportunity_discovery'
  | 'idea_validation'
  | 'project_handoff'
  | 'post_launch_review'
  | 'custom';

export type ChannelArtifactPermissionVisibility = 'channel_members' | 'specific_members' | 'workspace_members';

export interface ChannelArtifactPermissions {
  visibility: ChannelArtifactPermissionVisibility;
  editorMemberIds: string[];
  viewerMemberIds: string[];
  allowExport: boolean;
}

export interface ChannelCanvas {
  id: string;
  channelId: string;
  title: string;
  purpose: ChannelCanvasPurpose;
  status: 'active' | 'archived';
  sourceRefs: string[];
  comments?: ChannelCanvasComment[];
  versionSnapshots?: ChannelCanvasVersionSnapshot[];
  discussionMessages?: ChannelCanvasDocumentDiscussionMessage[];
  discussionParticipants?: ChannelCanvasDocumentDiscussionParticipants;
  directoryPath?: string[];
  permissions?: ChannelArtifactPermissions;
  createdBy: string;
  createdAt: string;
  updatedBy?: string;
  updatedAt: string;
}

export type ChannelCanvasRoleAgentKey = 'architect' | 'data_analyst' | 'developer' | 'product_manager' | 'ued';

export interface ChannelCanvasCommentReply {
  authorLabel?: string;
  createdAt: string;
  id: string;
  text: string;
}

export interface ChannelCanvasComment {
  anchorText?: string;
  blockId?: string;
  createdAt: string;
  id: string;
  replies?: ChannelCanvasCommentReply[];
  resolvedAt?: string;
  status: 'open' | 'resolved';
  scope: 'annotation' | 'document';
  text: string;
}

export interface ChannelCanvasVersionBlockSnapshot {
  body: string;
  kind: ChannelCanvasBlockKind;
  noteFormat?: ChannelCanvasNoteFormat;
  order: number;
  title: string;
}

export interface ChannelCanvasVersionSnapshot {
  blocks: ChannelCanvasVersionBlockSnapshot[];
  createdAt: string;
  id: string;
  label: string;
  title: string;
}

export type ChannelCanvasDocumentDiscussionActionKind =
  | 'create_list_item'
  | 'handoff_deliveryhub'
  | 'propose_opportunity'
  | 'query_ontocore';

export type ChannelCanvasDocumentDiscussionActionStatus = 'confirmed' | 'done' | 'pending';

export interface ChannelCanvasDocumentDiscussionActionProposal {
  /** @deprecated 旧对话框式确认的门槛标记；2.4 起整包走行内 HITL 确认，仅为兼容历史数据保留。 */
  confirmationRequired?: boolean;
  description: string;
  id: string;
  kind: ChannelCanvasDocumentDiscussionActionKind;
  label: string;
  resultLabel?: string;
  status?: ChannelCanvasDocumentDiscussionActionStatus;
  targetSystem: 'DeliveryHub' | 'OntoCore' | 'SignalHub';
}

export type ChannelCanvasActionPacketStatus = 'executed' | 'partially_executed' | 'pending' | 'rejected';

/** 行动包单项动作的执行回执：结果摘要 + 回执 id（如创建出的 List 项 id / 意图记录 id）。 */
export interface ChannelCanvasActionPacketReceipt {
  actionId: string;
  executedAt?: string;
  receiptId: string;
  summary: string;
}

/**
 * Agent 行动包的 HITL 状态：pending →（人工逐项勾选确认）executed | partially_executed | rejected。
 * 状态与回执持久化在讨论消息上，随 canvas.discussionMessages 走既有讨论 patch 路径。
 */
export interface ChannelCanvasActionPacketState {
  decidedAt?: string;
  receipts: ChannelCanvasActionPacketReceipt[];
  status: ChannelCanvasActionPacketStatus;
}

export interface ChannelCanvasDocumentDiscussionMessage {
  actionPacket?: ChannelCanvasActionPacketState;
  actionProposals?: ChannelCanvasDocumentDiscussionActionProposal[];
  /** Agent 消息的 `agent:` 来源标记（如 agent:document-agent-architect），行动包产物沿用。 */
  authorAgentRef?: string;
  authorLabel: string;
  authorType: 'agent' | 'user';
  bodyToAppend?: string;
  id: string;
  isAppendedToDocument?: boolean;
  titleToAppend?: string;
  text: string;
}

export interface ChannelCanvasDocumentDiscussionParticipants {
  managedAgentIds: string[];
  memberIds: string[];
  roleKeys: ChannelCanvasRoleAgentKey[];
}

export type ChannelCanvasBlockKind =
  | 'note'
  | 'image'
  | 'attachment'
  | 'evidence'
  | 'assumption'
  | 'decision'
  | 'experiment'
  | 'list_ref'
  | 'package_ref';

/**
 * note 块的显式内容格式。缺省视为 rich_text；todo / table 由创建与转换入口显式落字段，
 * 运行时渲染与模型判定只看该字段，不再对 body 做正则嗅探（旧快照由 v7→v8 迁移补齐）。
 */
export type ChannelCanvasNoteFormat = 'rich_text' | 'table' | 'todo';

export type ChannelCanvasTableMergedCell = {
  columnSpan: number;
  rowSpan: number;
};

export type ChannelCanvasTableHighlightColor =
  | 'blue'
  | 'gray'
  | 'green'
  | 'orange'
  | 'pink'
  | 'purple'
  | 'red'
  | 'teal'
  | 'yellow';

export type ChannelCanvasTableVerticalAlign = 'bottom' | 'middle' | 'top';

/**
 * 表格 note 块的结构化样式元数据。历史上（v8 及更早）序列化进 body 尾部的
 * `cognitive-os-table-meta` HTML 注释，v8→v9 迁移后落在 block.tableMetadata 结构化字段，
 * 随 channel_canvas_blocks 的 jsonb 往返；运行时读写只看该字段，不再往 body 藏注释。
 */
export type ChannelCanvasTableMetadata = {
  columnWidths?: Record<number, number>;
  hasLeftHeaderColumn?: boolean;
  highlightedCells?: Record<string, ChannelCanvasTableHighlightColor>;
  mergedCells?: Record<string, ChannelCanvasTableMergedCell>;
  rowHeights?: Record<number, number>;
  tableWidth?: number;
  verticalAlign?: ChannelCanvasTableVerticalAlign;
};

export interface ChannelCanvasBlock {
  id: string;
  canvasId: string;
  channelId: string;
  kind: ChannelCanvasBlockKind;
  noteFormat?: ChannelCanvasNoteFormat;
  /** 表格块（noteFormat === 'table'）的结构化样式元数据；非表格块缺省不落此字段。 */
  tableMetadata?: ChannelCanvasTableMetadata;
  title: string;
  body: string;
  sourceRefs: string[];
  linkedSignalIds: string[];
  linkedIdeaIds: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  order: number;
}

export type ChannelListKind =
  | 'signal_tracker'
  | 'experiment_tracker'
  | 'decision_tracker'
  | 'risk_tracker'
  | 'custom';

export interface ChannelListField {
  id: string;
  label: string;
  type: 'text' | 'select' | 'user' | 'date' | 'number' | 'url' | 'status';
  options?: string[];
  required?: boolean;
}

export interface ChannelListSavedView {
  id: string;
  title: string;
  filter: 'all' | 'open' | 'done';
  fieldFilters?: Record<string, string>;
  searchQuery?: string;
  sort?: {
    direction: 'asc' | 'desc';
    fieldId: string;
  };
}

export interface ChannelList {
  id: string;
  channelId: string;
  title: string;
  kind: ChannelListKind;
  fields: ChannelListField[];
  activeViewId?: string;
  views?: ChannelListSavedView[];
  status: 'active' | 'archived';
  sourceRefs: string[];
  directoryPath?: string[];
  permissions?: ChannelArtifactPermissions;
  createdBy: string;
  createdAt: string;
  updatedBy?: string;
  updatedAt: string;
}

export interface ChannelListItemComment {
  id: string;
  authorLabel?: string;
  createdAt: string;
  text: string;
}

export interface ChannelListItem {
  id: string;
  listId: string;
  channelId: string;
  title: string;
  fieldValues: Record<string, string | number | boolean | null>;
  comments?: ChannelListItemComment[];
  sourceRefs: string[];
  linkedSignalIds: string[];
  linkedIdeaIds: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  status: 'open' | 'in_progress' | 'done' | 'archived';
  order: number;
}

export interface ChannelHuddleNote {
  id: string;
  channelId: string;
  title: string;
  status: 'draft' | 'ready' | 'archived';
  summary: string;
  attendeeNames: string[];
  agenda: string[];
  decisions: string[];
  todos: string[];
  actionRecommendations: string[];
  risks: string[];
  opportunityLeads: string[];
  sourceRefs: string[];
  generatedListItemIds: string[];
  generatedOpportunityIds: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ChannelWorkflowScheduleFrequency =
  | 'once'
  | 'hourly'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'cron';
export type ChannelWorkflowHolidayCalendar = 'cn_fixed_holidays' | 'us_fixed_holidays';

export interface ChannelWorkflowScheduleConfig {
  cronExpression?: string;
  daysOfWeek?: number[];
  endAt?: string;
  frequency: ChannelWorkflowScheduleFrequency;
  holidayCalendar?: ChannelWorkflowHolidayCalendar;
  holidayCalendarSourceRef?: string;
  interval: number;
  occurrenceCount?: number;
  skipDates?: string[];
  startAt: string;
  timezone: string;
  weekOfMonth?: number;
}

export type ChannelWorkflowScopeKind = 'personal' | 'channel' | 'public';
export type ChannelWorkflowScopeVisibility = 'private' | 'channel' | 'workspace';
export type ChannelWorkflowScopeApprovalRole = 'self' | 'channel_admin' | 'super_admin';
export type ChannelWorkflowApprovalStatus = 'not_required' | 'pending' | 'approved' | 'rejected';

export interface ChannelWorkflowScope {
  approvalRequired: boolean;
  channelIds: string[];
  kind: ChannelWorkflowScopeKind;
  label: string;
  readChannelIds: string[];
  requiredApproverRole: ChannelWorkflowScopeApprovalRole;
  visibility: ChannelWorkflowScopeVisibility;
}

export interface ChannelWorkflowApprovalState {
  decidedAt?: string;
  decidedBy?: string;
  requestedAt?: string;
  requiredApproverRole: ChannelWorkflowScopeApprovalRole;
  status: ChannelWorkflowApprovalStatus;
}

export interface ChannelWorkflowExecutionPermissions {
  allowedActorIds: string[];
}

export interface ChannelWorkflowTemplateMetadata {
  id: string;
  sourceRef: string;
}

export interface ChannelWorkflowDraftTestRunSummary {
  dryRunStatus: ChannelWorkflowRunStatus;
  externalActionCount: number;
  runtimeStepCount: number;
  stepCount: number;
  variableKeys: string[];
}

export interface ChannelWorkflowDraftVersionSummary {
  changedFields: string[];
  previousUpdatedAt?: string;
  sourceRefDelta: number;
  stepDelta: number;
  summary: string;
  triggerChanged: boolean;
}

export interface ChannelWorkflowDraft {
  id: string;
  channelId: string;
  title: string;
  trigger: string;
  schedule?: ChannelWorkflowScheduleConfig;
  steps: string[];
  stepDetails?: ChannelWorkflowStepDetail[];
  scope?: ChannelWorkflowScope;
  approval?: ChannelWorkflowApprovalState;
  executionPermissions?: ChannelWorkflowExecutionPermissions;
  template?: ChannelWorkflowTemplateMetadata;
  testRunSummary?: ChannelWorkflowDraftTestRunSummary;
  versionSummary?: ChannelWorkflowDraftVersionSummary;
  status: 'draft' | 'published' | 'disabled' | 'archived';
  sourceRefs: string[];
  actorId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChannelWorkflowStepButton {
  description?: string;
  href?: string;
  kind?: 'workflow_action' | 'external_link' | 'human_input';
  label: string;
  statusLabel?: string;
  value: string;
  variant?: 'primary' | 'secondary' | 'danger';
}

export type ChannelWorkflowFormQuestionType = 'short_text' | 'long_text' | 'single_select' | 'multi_select';

export interface ChannelWorkflowFormQuestion {
  id: string;
  label: string;
  type: ChannelWorkflowFormQuestionType;
  required?: boolean;
  options?: string[];
}

export interface ChannelWorkflowFormConfig {
  title: string;
  questions: ChannelWorkflowFormQuestion[];
}

export type ChannelWorkflowBaseStepType =
  | 'send_message'
  | 'collect_form'
  | 'update_list_item'
  | 'write_canvas'
  | 'request_approval'
  | 'condition_branch';

export type ChannelWorkflowAgentStepType =
  | 'context_injector'
  | 'agent_caller'
  | 'human_checkpoint'
  | 'output_router'
  | 'external_action_request'
  | 'evaluation_collector';

export type ChannelWorkflowStepDetailType = ChannelWorkflowBaseStepType | ChannelWorkflowAgentStepType;

export type ChannelWorkflowAgentSource = 'internal' | 'external';
export type ChannelWorkflowCheckpointDecision = 'approved' | 'needs_changes' | 'rejected';
export type ChannelWorkflowOutputRouteTarget =
  | 'message'
  | 'canvas'
  | 'list_item'
  | 'opportunity_draft'
  | 'action_request'
  | 'agent_management_submission';

export interface ChannelWorkflowContextScope {
  channelId: string;
  threadId?: string;
  canvasId?: string;
  listId?: string;
  messageIds?: string[];
  listItemIds?: string[];
  contextSnapshotId?: string;
  topicRefs?: string[];
  opportunityRefs?: string[];
  sourceRefs: string[];
  permissionScope: string[];
}

export interface ChannelWorkflowAgentCallConfig {
  agentId: string;
  agentVersion?: string;
  allowedActions: string[];
  blockedActions: string[];
  contextRefs: string[];
  outputSchemaRef?: string;
  promptTemplate: string;
  purpose: string;
  registryRef?: string;
  source: ChannelWorkflowAgentSource;
}

export interface ChannelWorkflowCheckpointConfig {
  checkpointReason: string;
  decisionOptions: ChannelWorkflowCheckpointDecision[];
  requiredReviewerRole?: string;
}

export interface ChannelWorkflowOutputRoute {
  id: string;
  idempotencyKey: string;
  payloadRef: string;
  requiresCheckpoint: boolean;
  target: ChannelWorkflowOutputRouteTarget;
  targetRef?: string;
}

export interface ChannelWorkflowExternalActionConfig {
  operation: string;
  payloadSchemaRef: string;
  receiptSchemaRef: string;
  targetSystem: string;
}

export type ChannelWorkflowConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'exists'
  | 'not_exists'
  | 'greater_than'
  | 'less_than';

export interface ChannelWorkflowConditionRule {
  operator: ChannelWorkflowConditionOperator;
  value?: string;
  variableRef: string;
}

export type ChannelWorkflowConditionBranchPath = 'then' | 'else';

export interface ChannelWorkflowNestedConditionBranchConfig {
  children?: ChannelWorkflowNestedConditionBranchConfig[];
  condition: ChannelWorkflowConditionRule;
  elseStepLabels?: string[];
  id: string;
  label: string;
  parentPath: ChannelWorkflowConditionBranchPath;
  thenStepLabels: string[];
}

export interface ChannelWorkflowConditionBranchConfig {
  condition: ChannelWorkflowConditionRule;
  elseStepLabels?: string[];
  nestedBranches?: ChannelWorkflowNestedConditionBranchConfig[];
  thenStepLabels: string[];
}

export type ChannelWorkflowStepValidationRuleType = 'required_variable' | 'condition';

export interface ChannelWorkflowStepValidationRule {
  condition?: ChannelWorkflowConditionRule;
  id: string;
  label: string;
  message?: string;
  type: ChannelWorkflowStepValidationRuleType;
  variableRef?: string;
}

export type ChannelWorkflowStepJumpTargetResolution = 'pending' | 'resolved';

export interface ChannelWorkflowStepJumpRule {
  condition?: ChannelWorkflowConditionRule;
  id: string;
  label: string;
  maxJumpCount?: number;
  targetResolution?: ChannelWorkflowStepJumpTargetResolution;
  targetStepLabel: string;
}

export interface ChannelWorkflowEvaluationConfig {
  agentRunRef?: string;
  proposalTarget?: 'agent_management' | 'channel_recommendation' | 'workflow_template';
  ratingOptions: string[];
}

export type ChannelWorkflowStepPostActionType = 'send_message' | 'run_workflow' | 'rewrite_variable';

export interface ChannelWorkflowStepPostAction {
  conditions?: ChannelWorkflowConditionRule[];
  id: string;
  inputVariables?: Record<string, string>;
  label: string;
  message?: string;
  targetVariableRef?: string;
  targetWorkflowDraftId?: string;
  type: ChannelWorkflowStepPostActionType;
  value?: string;
  variables?: string[];
}

export interface ChannelWorkflowStepConfig {
  agent?: ChannelWorkflowAgentCallConfig;
  buttons?: ChannelWorkflowStepButton[];
  checkpoint?: ChannelWorkflowCheckpointConfig;
  conditionBranch?: ChannelWorkflowConditionBranchConfig;
  contextScope?: ChannelWorkflowContextScope;
  evaluation?: ChannelWorkflowEvaluationConfig;
  executionPermissions?: ChannelWorkflowExecutionPermissions;
  externalAction?: ChannelWorkflowExternalActionConfig;
  form?: ChannelWorkflowFormConfig;
  humanCheckpointRequired?: boolean;
  jumpRules?: ChannelWorkflowStepJumpRule[];
  message?: string;
  permissionScope?: string[];
  postActions?: ChannelWorkflowStepPostAction[];
  riskLevel?: RiskLevel;
  routes?: ChannelWorkflowOutputRoute[];
  sourceRefs?: string[];
  triggerConditions?: ChannelWorkflowConditionRule[];
  variables?: string[];
  validationRules?: ChannelWorkflowStepValidationRule[];
}

export interface ChannelWorkflowStepDetail {
  id: string;
  type: ChannelWorkflowStepDetailType;
  label: string;
  config: ChannelWorkflowStepConfig;
}

export type ChannelWorkflowRunStatus =
  | 'complete'
  | 'in_progress'
  | 'workflow_error'
  | 'canceled'
  | 'awaiting_user_action';

export type ChannelWorkflowRunStepStatus =
  | ChannelWorkflowRunStatus
  | 'blocked'
  | 'pending'
  | 'skipped'
  | 'waiting_external_receipt';

export interface ChannelWorkflowRunStep {
  step: string;
  status: ChannelWorkflowRunStepStatus;
  completedAt?: string;
  error?: string;
}

export interface ChannelWorkflowFormAnswer {
  questionId: string;
  label: string;
  value: string;
}

export interface ChannelWorkflowFormResponse {
  id: string;
  stepId: string;
  formTitle: string;
  respondentId: string;
  respondentName: string;
  submittedAt: string;
  answers: ChannelWorkflowFormAnswer[];
  sourceRefs: string[];
  generatedMessageId?: string;
}

export interface ChannelWorkflowRun {
  id: string;
  channelId: string;
  draftId: string;
  title: string;
  trigger: string;
  status: ChannelWorkflowRunStatus;
  stepResults: ChannelWorkflowRunStep[];
  sourceRefs: string[];
  actorId: string;
  startedAt: string;
  completedAt?: string;
  failureReason?: string;
  retryCount: number;
  retryAvailable: boolean;
  inputVariables?: Record<string, string>;
  formResponses?: ChannelWorkflowFormResponse[];
}

export type WorkflowReliabilityRecordKind =
  | 'generation_validation'
  | 'scheduled_tick'
  | 'outbox_retry'
  | 'dead_letter'
  | 'receipt_replay';

export type WorkflowReliabilityRecordStatus = 'recorded' | 'replayed' | 'failed' | 'dead_lettered';

export interface WorkflowReliabilityRecord {
  id: string;
  workspaceId: string;
  workflowRunId?: string;
  workflowDraftId?: string;
  kind: WorkflowReliabilityRecordKind;
  idempotencyKey: string;
  status: WorkflowReliabilityRecordStatus;
  createdAt: string;
  updatedAt: string;
  sourceRefs: string[];
}

export interface WorkflowFailureRemediation {
  workflowRunId?: string;
  workflowDraftId?: string;
  failureReason: string;
  retryAvailable: boolean;
  remediationAction: 'retry_run' | 'replay_outbox' | 'inspect_receipt' | 'edit_draft';
  sourceRefs: string[];
}

export type ChannelParticipantKind = 'human' | 'ai';
export type ChannelParticipantPresence = 'online' | 'away' | 'offline';
export type ChannelInvitationStatus = 'pending' | 'accepted' | 'rejected' | 'expired';
export type ChannelMessageKind =
  | 'message'
  | 'ai_insight'
  | 'summary_card'
  | 'decision_card'
  | 'action_card'
  | 'shared_post';
export type ChannelSmartLinkKey = 'summary' | 'diff' | 'radar' | 'actions' | 'knowledge' | 'review' | 'governance';

export interface ChannelSharedPost {
  title: string;
  url?: string;
  sourceLabel?: string;
}

export interface ChannelMessageReactionSummary {
  key: string;
  label: string;
  userIds: string[];
}

export interface ChannelMessagePollOption {
  id: string;
  label: string;
  voterIds: string[];
}

export interface ChannelMessagePoll {
  id: string;
  options: ChannelMessagePollOption[];
  selectionMode: 'single';
  title: string;
}

export type ChannelMessageAttachmentKind = 'image' | 'file';

export interface ChannelMessageAttachmentInput {
  id?: string;
  name: string;
  mimeType: string;
  size: number;
  kind?: ChannelMessageAttachmentKind;
  url?: string;
}

export interface ChannelMessageAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: ChannelMessageAttachmentKind;
  url?: string;
  uploaderId: string;
  uploaderName: string;
  sourceRefs: string[];
  createdAt: string;
}

export interface ChannelMember {
  id: string;
  channelId: string;
  name: string;
  kind: ChannelParticipantKind;
  role: string;
  presence: ChannelParticipantPresence;
  isAdmin?: boolean;
  aiMode?: Channel['aiMode'];
  externalOrgRef?: string;
  invitationStatus?: ChannelInvitationStatus;
  invitedAt?: string;
  invitedBy?: string;
  joinedAt?: string;
  rejectedAt?: string;
  revokedAt?: string;
}

export interface ChannelMessage {
  id: string;
  channelId: string;
  authorId: string;
  authorName: string;
  authorKind: ChannelParticipantKind;
  authorRole: string;
  content: string;
  createdAt: string;
  editedAt?: string;
  editedById?: string;
  kind: ChannelMessageKind;
  replyToMessageId?: string;
  replyToAuthorName?: string;
  replyToContentPreview?: string;
  savedByUserIds?: string[];
  laterByUserIds?: string[];
  mentionedUserIds?: string[];
  poll?: ChannelMessagePoll;
  reactionSummary?: ChannelMessageReactionSummary[];
  sharedPost?: ChannelSharedPost;
  attachments?: ChannelMessageAttachment[];
  sourceRefs?: string[];
  workflowActions?: ChannelWorkflowStepButton[];
}

export interface ChannelSmartLink {
  key: ChannelSmartLinkKey;
  label: string;
  description: string;
  count?: number;
}

export interface ChannelWorkspace {
  channel: Channel;
  admins: ChannelMember[];
  participants: ChannelMember[];
  aiParticipants: ChannelMember[];
  messages: ChannelMessage[];
  threads: ChannelThread[];
  discussions: ChannelDiscussion[];
  pinnedItems: ChannelPinnedItem[];
  canvases: ChannelCanvas[];
  canvasBlocks: ChannelCanvasBlock[];
  lists: ChannelList[];
  listItems: ChannelListItem[];
  huddleNotes: ChannelHuddleNote[];
  smartLinks: ChannelSmartLink[];
  relatedTopics: Topic[];
  relatedDiffs: CognitiveDiff[];
  relatedActions: ActionItem[];
  contextMetrics: {
    participants: number;
    topics: number;
    diffs: number;
    actions: number;
  };
}

export interface ChannelSummarySnapshot {
  channelId: string;
  updatedAt: string;
  primaryTheme: string;
  consensus: string[];
  relationships: string[];
  tacitPatterns: string[];
  scenarios: string[];
  openQuestions: string[];
  knowledgeCandidates: string[];
  relatedIdeas: string[];
  evidenceTrailCount: number;
}

export interface ChannelDailyInsightExternalSignal {
  id: string;
  sourceId?: string;
  source: string;
  title: string;
  summary: string;
  confidence: number;
  url?: string;
  publishedAt?: string;
  tags?: string[];
  candidateIdeaTitle?: string;
}

export interface ChannelDailyInsightChange {
  id: string;
  title: string;
  type: Topic['change'];
  evidenceCount: number;
  confidence: number;
}

export interface ChannelDailyInsightCandidateIdea {
  id: string;
  title: string;
  confidence: number;
  feedbackPriority: 'low' | 'medium' | 'high';
}

export interface ChannelDailyInsightLearningSignal {
  projectId: string;
  title: string;
  summary: string;
}

export interface ChannelDailyInsight {
  channelId: string;
  generatedAt: string;
  internalSummary: string[];
  externalSignals: ChannelDailyInsightExternalSignal[];
  externalSourceCoverage?: {
    sourceCount: number;
    enabledSourceCount: number;
    healthySourceCount: number;
    latestRunAt?: string;
  };
  changes: ChannelDailyInsightChange[];
  candidateIdeas: ChannelDailyInsightCandidateIdea[];
  recommendedActions: string[];
  /** 仅当调用方提供复盘学习回流时填充；省略时输出与历史逐字节一致。 */
  learningSignals?: ChannelDailyInsightLearningSignal[];
}

export type ExternalInformationSourceType = 'rss' | 'web' | 'newsletter' | 'report' | 'manual';
export type ExternalInformationSourceCadence = 'hourly' | 'daily' | 'weekly';
export type ExternalInformationSourceTrustLevel = 'verified' | 'curated' | 'open_web';
export type ExternalScannerSourcePolicyGate = 'approved' | 'requires_legal_review' | 'blocked';
export type ExternalScannerLegalBasis =
  | 'authorized_source'
  | 'official_api'
  | 'rss'
  | 'public_low_risk'
  | 'manual_upload';
export type ExternalScannerRobotsStatus = 'allowed' | 'disallowed' | 'unknown' | 'not_applicable';
export type ExternalScannerContentLicense = 'open' | 'unknown' | 'restricted' | 'internal';
export type ExternalScannerRiskFlag =
  | 'personal_data'
  | 'copyright'
  | 'anti_crawl'
  | 'login_required'
  | 'paid_content'
  | 'competitive_sensitive';

export interface ExternalInformationSource {
  id: string;
  channelId: string;
  name: string;
  type: ExternalInformationSourceType;
  url: string;
  ownerRole: string;
  cadence: ExternalInformationSourceCadence;
  trustLevel: ExternalInformationSourceTrustLevel;
  enabled: boolean;
  tags: string[];
  lastScannedAt?: string;
  legalBasis?: ExternalScannerLegalBasis;
  robotsStatus?: ExternalScannerRobotsStatus;
  contentLicense?: ExternalScannerContentLicense;
  riskFlags?: ExternalScannerRiskFlag[];
  sourcePolicyGate?: ExternalScannerSourcePolicyGate;
  sourcePolicyReason?: string;
}

export type ExternalScannerJobStatus = 'queued' | 'dispatched' | 'accepted' | 'failed';

export interface ExternalScannerJob {
  id: string;
  sourceId: string;
  channelId: string;
  status: ExternalScannerJobStatus;
  requestedBy: string;
  requestedAt: string;
  idempotencyKey: string;
  dispatchEndpoint: '/external-scanner/jobs';
  callbackUrl: '/api/external-scanner/webhooks/results';
  payload: {
    sourceName: string;
    sourceUrl: string;
    sourceType: ExternalInformationSourceType;
    cadence: ExternalInformationSourceCadence;
    trustLevel: ExternalInformationSourceTrustLevel;
    tags: string[];
  };
}

export type ExternalInformationScanRunStatus = 'queued' | 'running' | 'succeeded' | 'failed';

export interface ExternalInformationScanSignal {
  id: string;
  sourceId: string;
  channelId: string;
  title: string;
  summary: string;
  url: string;
  publishedAt: string;
  confidence: number;
  tags: string[];
  candidateIdeaTitle?: string;
}

export interface ExternalInformationScanRun {
  id: string;
  externalRunId?: string;
  sourceId: string;
  channelId: string;
  status: ExternalInformationScanRunStatus;
  startedAt: string;
  completedAt?: string;
  receivedAt?: string;
  receivedBy?: string;
  createdBy?: 'external_scanner_service' | 'local_demo_fixture';
  idempotencyKey?: string;
  signalCount: number;
  signals: ExternalInformationScanSignal[];
  rawContentRefs?: string[];
  errorMessage?: string;
}

export interface ExternalScannerResultPacket {
  externalRunId: string;
  sourceId: string;
  channelId: string;
  status: 'succeeded' | 'failed';
  fetchedAt: string;
  idempotencyKey: string;
  signals: ExternalInformationScanSignal[];
  rawContentRefs: string[];
  errorMessage?: string;
}

export interface ExternalScannerResultPacketV2 {
  schemaVersion: 'external-scanner.result.v2';
  tenantId: string;
  workspaceId: string;
  jobId?: string;
  externalRunId: string;
  sourceId: string;
  channelId: string;
  status: 'succeeded' | 'failed' | 'blocked';
  fetchedAt: string;
  idempotencyKey: string;
  sourcePolicy: {
    gate: ExternalScannerSourcePolicyGate;
    reason: string;
    reviewedBy?: string;
  };
  legalBasis: ExternalScannerLegalBasis;
  robotsStatus: ExternalScannerRobotsStatus;
  contentLicense: ExternalScannerContentLicense;
  dedupeHashes: string[];
  signals: ExternalInformationScanSignal[];
  digest: {
    title: string;
    summary: string;
    keyChanges: string[];
    candidateIdeas: string[];
  };
  rawContentRefs: string[];
  riskFlags: ExternalScannerRiskFlag[];
  errorMessage?: string;
}

export interface ExternalScanCandidateIdea {
  title: string;
  sourceSignalId: string;
  confidence: number;
}

export interface ExternalInformationScanDigest {
  channelId: string;
  sourceCount: number;
  enabledSourceCount: number;
  healthySourceCount: number;
  latestRunAt?: string;
  signals: ChannelDailyInsightExternalSignal[];
  candidateIdeas: ExternalScanCandidateIdea[];
  recommendedActions: string[];
}

export type SignalSourceType =
  | 'channel_message'
  | 'channel_thread'
  | 'external_scan'
  | 'knowledge_callback'
  | 'review'
  | 'metric_alert'
  | 'manual';

export type SignalType =
  | 'customer_pain'
  | 'market_change'
  | 'knowledge_gap'
  | 'risk'
  | 'metric_shift'
  | 'reuse_pattern'
  | 'idea_seed';

export type SignalStatus = 'new' | 'triaged' | 'merged' | 'promoted_to_opportunity' | 'dismissed';

export type SignalRecommendedAction =
  | 'observe'
  | 'ask_ai_research'
  | 'promote_opportunity'
  | 'request_human_review'
  | 'ignore';

export interface SignalSourceRef {
  type: SignalSourceType;
  id: string;
  label?: string;
  parentId?: string;
  url?: string;
  occurredAt?: string;
}

export interface SignalPermissionScope {
  visibility: 'channel_members' | 'approved_cross_channel' | 'workspace_members';
  sourceChannelId?: string;
  requiresSourceChannelAdminConfirmation: boolean;
  requiresTargetChannelAdminConfirmation: boolean;
}

export interface Signal {
  id: string;
  title: string;
  summary: string;
  signalType: SignalType;
  sourceRef: SignalSourceRef;
  channelIds: string[];
  evidenceRefs: string[];
  ontologyRefs: string[];
  confidence: number;
  heat: number;
  status: SignalStatus;
  recommendedAction: SignalRecommendedAction;
  sensitivity: 'public' | 'internal' | 'restricted';
  permission: SignalPermissionScope;
  tags: string[];
  relatedIdeaIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type OpportunityStatus =
  | 'emerging'
  | 'triaged'
  | 'validating'
  | 'ready_for_project'
  | 'in_project'
  | 'launched'
  | 'reviewing'
  | 'archived'
  | 'dismissed';

export interface Opportunity {
  id: string;
  title: string;
  summary: string;
  status: OpportunityStatus;
  ownerRole?: string;
  channelIds: string[];
  signalIds: string[];
  sourceRefs: SignalSourceRef[];
  evidenceRefs: string[];
  ontologyRefs: string[];
  relatedIdeaIds: string[];
  hypothesisIds: string[];
  knowledgeInteractionIds: string[];
  heatScore: number;
  evidenceStrength: number;
  knowledgeSupport: number;
  businessImpact: number;
  riskLevel: RiskLevel;
  createdAt: string;
  updatedAt: string;
}

export type HypothesisStatus = 'draft' | 'researching' | 'supported' | 'contradicted' | 'validated' | 'invalidated';

export interface HypothesisRecord {
  id: string;
  opportunityId: string;
  statement: string;
  status: HypothesisStatus;
  evidenceRefs: string[];
  ontologyRefs: string[];
  ownerRole?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EvidenceGraphLink {
  id: string;
  fromRef: string;
  toRef: string;
  relationship: 'supports' | 'contradicts' | 'explains' | 'depends_on' | 'derived_from';
  confidence: number;
}

export interface EvidenceGraph {
  id: string;
  opportunityId: string;
  nodeRefs: string[];
  links: EvidenceGraphLink[];
  ontologyRefs: string[];
  updatedAt: string;
}

export type KnowledgeInteractionDirection = 'knowledge_to_cognitive_os' | 'cognitive_os_to_knowledge';
export type KnowledgeInteractionStatus = 'received' | 'proposed' | 'approved' | 'synced' | 'rejected' | 'failed';
export type KnowledgeInteractionDirectionV2 = 'outbound_query' | 'outbound_sync' | 'inbound_callback';
export type KnowledgeInteractionStatusV2 =
  | 'queued'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'blocked'
  | 'received'
  | 'approved'
  | 'rejected'
  | 'synced';
export type KnowledgeInteractionSourceObjectType =
  | 'channel'
  | 'idea'
  | 'project_package'
  | 'review'
  | 'work_order'
  | 'signal'
  | 'knowledge_callback';
export type CognitiveOsSensitivity = 'public' | 'internal' | 'confidential' | 'restricted';

export interface KnowledgeInteractionRecord {
  id: string;
  direction: KnowledgeInteractionDirection;
  status: KnowledgeInteractionStatus;
  summary: string;
  channelId?: string;
  opportunityId?: string;
  knowledgeBaseRef?: string;
  ontologyRefs: string[];
  sourceRefs: string[];
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeInteractionRecordV2 {
  id: string;
  tenantId: string;
  workspaceId: string;
  direction: KnowledgeInteractionDirectionV2;
  operation: string;
  sourceObjectType: KnowledgeInteractionSourceObjectType;
  sourceObjectId: string;
  channelId?: string;
  ideaId?: string;
  projectPackageId?: string;
  reviewId?: string;
  permissionScope: string;
  sensitivity: CognitiveOsSensitivity;
  requestedBy: string;
  serviceAccount?: string;
  status: KnowledgeInteractionStatusV2;
  linkedKnowledgeIds: string[];
  ontologyRefs: string[];
  sourceRefs: string[];
  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };
  createdAt: string;
  completedAt?: string;
}

export interface ComposeChannelMessageInput {
  channel: Channel;
  channelMembers?: ChannelMember[];
  content: string;
  currentMessageCount: number;
  humanActor: ChannelMember;
  attachments?: ChannelMessageAttachmentInput[];
  aiActor?: ChannelMember;
  now: string;
  poll?: ChannelMessagePoll;
  replyToMessage?: ChannelMessage;
  sharedPost?: ChannelSharedPost;
  sourceRefs?: string[];
}

export interface ChannelMessageCompositionResult {
  messages: ChannelMessage[];
  auditEvent?: AuditEvent;
  openSmartLink?: ChannelSmartLinkKey;
}

export type ChannelKnowledgeBlockType = 'relationship' | 'structure' | 'pattern' | 'scenario' | 'open_question';
export type ChannelKnowledgePacketReviewStatus = 'pending_admin_review' | 'approved_for_sync' | 'rejected';

export interface ChannelKnowledgeBlock {
  id: string;
  type: ChannelKnowledgeBlockType;
  title: string;
  content: string;
  sourceEvidenceRefs: string[];
}

export interface ChannelKnowledgePacket {
  id: string;
  sourceChannelId: string;
  sourceChannelName: string;
  summaryUpdatedAt: string;
  targetKnowledgeBase: 'external-knowledge-base';
  reviewStatus: ChannelKnowledgePacketReviewStatus;
  sensitivity: 'internal';
  permission: {
    visibility: 'channel_members';
    requiresAdminApproval: boolean;
    adminRole: string;
  };
  blocks: ChannelKnowledgeBlock[];
  vectorHints: {
    topics: string[];
    entities: string[];
    relationships: string[];
    retrievalScenarios: string[];
  };
  traceability: {
    messageIds: string[];
    diffIds: string[];
    topicIds: string[];
    ideaIds: string[];
    knowledgeCandidateIds: string[];
  };
  createdAt: string;
  approvedAt?: string;
}

export type ChannelIdeaCandidateReviewStatus = 'suggested' | 'accepted_for_research' | 'rejected';

export interface ChannelIdeaCandidate {
  id: string;
  sourceChannelId: string;
  sourceChannelName: string;
  sourceKnowledgePacketId: string;
  reviewStatus: ChannelIdeaCandidateReviewStatus;
  title: string;
  rationale: string[];
  researchQuestions: string[];
  nextAction: string;
  confidence: number;
  idea: IdeaRecord;
  createdAt: string;
  reviewedAt?: string;
}

export type AiGovernanceAction =
  | 'observe_channel'
  | 'respond_to_mention'
  | 'suggest_research_task'
  | 'sync_knowledge_packet'
  | 'recommend_cross_channel_content'
  | 'push_project_handoff';

export type AiActionDecision = 'allowed_with_log' | 'allowed_after_approval' | 'blocked_until_approval';

export interface ChannelRiskRule {
  riskLevel: RiskLevel;
  defaultDecision: AiActionDecision;
  requiresAdminApproval: boolean;
  description: string;
}

export type ChannelGovernanceRole =
  | 'channel_admin'
  | 'channel_member'
  | 'ai_expert_colleague'
  | 'ai_facilitator';

export interface ChannelGovernanceRoleAssignment {
  memberId: string;
  name: string;
  kind: ChannelParticipantKind;
  role: string;
  governanceRole: ChannelGovernanceRole;
  canInviteMembers: boolean;
  canApproveKnowledge: boolean;
  canApproveHighRiskActions: boolean;
  canProposeKnowledge: boolean;
  canObserve: boolean;
}

export interface ChannelInvitationGovernanceRecord {
  memberId: string;
  name: string;
  role: string;
  status: ChannelInvitationStatus;
  invitedAt?: string;
  invitedBy?: string;
  invitedByName?: string;
  decidedAt?: string;
  nextAction: string;
}

export interface ChannelAiRoleDirectoryItem {
  memberId: string;
  name: string;
  role: string;
  aiMode: Channel['aiMode'];
  canObserve: boolean;
  canRespondWhenMentioned: boolean;
  canProactivelySuggest: boolean;
  canActWithoutMention: boolean;
}

export interface ChannelPermissionMatrixRow {
  memberId: string;
  name: string;
  kind: ChannelParticipantKind;
  governanceRole: ChannelGovernanceRole;
  canInviteMembers: boolean;
  canManageAiRoles: boolean;
  canApproveKnowledge: boolean;
  canApproveHighRiskActions: boolean;
  canProposeKnowledge: boolean;
  canRecommendCrossChannelContent: boolean;
  canEditProjectDashboard: boolean;
}

export interface ChannelKnowledgeRecommendationGovernance {
  status: ChannelKnowledgePacketReviewStatus;
  requiresAdminConfirmation: boolean;
  approverIds: string[];
  confirmationAction: string;
}

export interface ChannelCrossReferencePolicy {
  canDiscoverRelatedContent: boolean;
  canRecommendIntoChannel: boolean;
  requiresSourceAdminConfirmation: boolean;
  requiresTargetAdminConfirmation: boolean;
  visibility: ChannelKnowledgePacket['permission']['visibility'];
  confirmationAction: string;
}

export type HighRiskActionScope =
  | 'internal_workflow'
  | 'collaboration_structure'
  | 'external_write'
  | 'sensitive_or_irreversible';

export interface HighRiskApprovalChainStep {
  riskLevel: RiskLevel;
  requiredApproverRole: string;
  requiredApproverCount: number;
  actionScope: HighRiskActionScope;
  approvalMode: 'log_only' | 'single_admin' | 'dual_control';
}

export interface ChannelGovernancePolicy {
  channelId: string;
  admins: string[];
  aiParticipants: string[];
  roleAssignments: ChannelGovernanceRoleAssignment[];
  invitationRecords: ChannelInvitationGovernanceRecord[];
  aiRoleDirectory: ChannelAiRoleDirectoryItem[];
  permissionMatrix: ChannelPermissionMatrixRow[];
  aiParticipation: {
    mode: Channel['aiMode'];
    canObserve: boolean;
    canRespondWhenMentioned: boolean;
    canProactivelySuggest: boolean;
    canActWithoutMention: boolean;
  };
  knowledgeSync: {
    visibility: ChannelKnowledgePacket['permission']['visibility'];
    reviewStatus: ChannelKnowledgePacket['reviewStatus'];
    canSyncToKnowledgeBase: boolean;
    requiresAdminApproval: boolean;
  };
  knowledgeRecommendation: ChannelKnowledgeRecommendationGovernance;
  crossChannelReferences: ChannelCrossReferencePolicy;
  approvalChain: HighRiskApprovalChainStep[];
  riskRules: ChannelRiskRule[];
}

export interface AiActionPermissionRequest {
  action: AiGovernanceAction;
  riskLevel: RiskLevel;
  hasAdminApproval?: boolean;
}

export interface AiActionPermissionResult {
  decision: AiActionDecision;
  requiresAdminApproval: boolean;
  reason: string;
}

export interface Topic {
  id: string;
  title: string;
  status: 'Seed' | 'Emerging' | 'Active' | 'Decision' | 'Experiment' | 'Settled' | 'Archived' | 'Reopened';
  heat: number;
  channelIds: string[];
  change: 'New' | 'Rising' | 'Cooling' | 'Shifted' | 'Contradicted' | 'Resolved' | 'Reopened' | 'Escalated';
}

export interface Evidence {
  id: string;
  label: string;
  strength: number;
}

export interface CounterEvidence {
  id: string;
  label: string;
  sourceMessageId?: string;
  strength: number;
}

export interface Assumption {
  id: string;
  label: string;
  status: AssumptionStatus;
}

export interface IdeaRecord {
  id: string;
  title: string;
  status: IdeaStatus;
  ownerName?: string;
  summary: string;
  sourceChannelId: string;
  relatedTopicIds: string[];
  evidence: Evidence[];
  counterEvidence?: CounterEvidence[];
  assumptions: Assumption[];
  successMetrics: string[];
  risks: string[];
  knowledgeLinks: string[];
  productType: '产品功能型' | '服务交付型' | '运营实验型' | 'AI Agent/自动化型';
}

// 战略拆解（top-down）：一句公司战略 / 季度 OKR 被拆成 3–6 个必赢战役（StrategyBet），
// 每个战役再联动既有的自底向上机会 / 想法（Opportunity / IdeaRecord），形成 top-down meets bottom-up。
export interface StrategyStatement {
  id: string;
  period: string;
  statement: string;
  createdAt: string;
}

export type StrategyBetStatus = 'proposed' | 'committed' | 'parked';

export interface StrategyBet {
  id: string;
  strategyId: string;
  title: string;
  objective: string;
  successMetrics: string[];
  linkedOpportunityIds: string[];
  linkedIdeaIds: string[];
  alignmentScore: number;
  status: StrategyBetStatus;
}

// 可行性评估（Feasibility Gate）：对一个候选（已验证想法 / 已承诺战役 / 机会）做四维可判定评估
// （市场 / 技术 / 资源 / 风险），并给出 go / no_go / hold 立项建议。纯函数、可判定，无 LLM 调用；
// 每个维度的评分/文案全部由输入（关联机会的业务影响、想法的证据强度/风险等）模板化派生，不编造事实。
export type FeasibilitySubjectKind = 'idea' | 'strategy_bet' | 'opportunity';

export type FeasibilityRecommendation = 'go' | 'no_go' | 'hold';

export interface FeasibilityDimension {
  score: number;
  rationale: string;
  signals: string[];
}

export interface FeasibilityAssessment {
  id: string;
  subjectId: string;
  subjectKind: FeasibilitySubjectKind;
  dimensions: {
    market: FeasibilityDimension;
    tech: FeasibilityDimension;
    resource: FeasibilityDimension;
    risk: FeasibilityDimension;
  };
  overallScore: number;
  recommendation: FeasibilityRecommendation;
  createdAt: string;
}

// 战略路线图（Roadmap · 排期）：把 S1 派生的必赢战役（StrategyBet）排进有序的季度/周期泳道，
// 并按可判定规则推导依赖边。纯函数、可判定，无 LLM 调用；rationale 全部由输入模板化派生，不编造事实。
// period 是一个有界周期标签（默认 '本季度' / '下季度' / '后续'，也可传入 Q 标签等自定义有界周期）。
export type RoadmapPeriod = string;

// 依赖排期健康：ok = 所有被依赖（更地基）战役都排在本战役同期或更早（顺序成立）；
// at_risk = 至少一支被依赖战役被排到了更晚的周期（顺序被破坏，通常是人工改期造成的），需标红。
export type RoadmapScheduleStatus = 'ok' | 'at_risk';

export interface RoadmapItem {
  id: string;
  betId: string;
  betTitle: string;
  period: RoadmapPeriod;
  laneOrder: number;
  dependencyBetIds: string[];
  rationale: string;
  // ②：本战役相对其依赖的排期健康；人工改期把地基战役拖到更晚周期时转为 at_risk（红）。
  scheduleStatus: RoadmapScheduleStatus;
  // ②：是否被人工改期（拖到非自动周期），供 UI 标记「已手动调整」。
  isManuallyScheduled: boolean;
}

export interface RoadmapSummary {
  periods: Array<{ period: RoadmapPeriod; count: number }>;
  totalItems: number;
  totalDependencyEdges: number;
  // ②：依赖顺序被破坏的战役数（红色排期风险），供路线图顶部横幅与下游告警使用。
  scheduleRiskCount: number;
}

// 执行监控（Execution Monitoring）：在「项目跟进」已跟踪的项目之上再叠一层健康度视角，
// 回答「在执行的项目健康吗、偏没偏离目标？」。纯函数、可判定，无 LLM 调用；健康度 / 偏差 / 告警 / 信号
// 全部由 ProjectTrackingItem 的既有字段（完成度、逾期/缺 Owner/缺 PRD 数、风险星级等）模板化派生，不编造事实。
export type ProjectExecutionHealthStatus = 'on_track' | 'at_risk' | 'blocked';

export interface ProjectExecutionHealth {
  projectId: string;
  title: string;
  owner: string;
  healthStatus: ProjectExecutionHealthStatus;
  progressPercent: number;
  progressVsTargetLabel: string;
  riskLevel: number;
  alerts: string[];
  signals: string[];
  nextCheckpoint: string;
}

export interface ExecutionMonitorSummary {
  total: number;
  onTrack: number;
  atRisk: number;
  blocked: number;
  atRiskOrBlockedCount: number;
}

// 数据分析（Data Analysis）：回答「数据说明了什么？」。读取执行监控健康度（E1）、项目跟进效果与进度偏差，
// 折算出可判定、可执行的洞察——效果归因、偏差趋势与组合级信号，作为迭代（E3）与复盘将要处理的原料。
// 纯函数、可判定，无 LLM 调用；headline / detail / signalStrength 全部由输入字段模板化派生，不编造任何结论。
export type ProjectDataInsightCategory = 'effect' | 'deviation' | 'risk' | 'trend';

export interface ProjectDataInsight {
  id: string;
  projectId: string;
  title: string;
  category: ProjectDataInsightCategory;
  headline: string;
  detail: string;
  signalStrength: number;
}

export interface DataAnalysisSummary {
  total: number;
  projectCount: number;
  countByCategory: Record<ProjectDataInsightCategory, number>;
  averageProgressPercent: number;
  topDeviation?: ProjectDataInsight;
  attentionInsightCount: number;
}

// 迭代（Iteration · 闭环）：回答「下一步怎么调？」。读数据分析洞察（E2）与执行健康（E1），
// 折算出可判定的迭代提案——每条都反哺飞轮更早的阶段：调整战役（回到战略拆解）、复制打法 / 新 Idea
// （反哺立项）、升级风险（回到项目跟进）、归档复盘（反哺复盘 / 知识）。纯函数、可判定，无 LLM 调用；
// title / rationale / targetHint / priority 全部由来源洞察与健康严重度模板化派生，不编造任何结论。
export type IterationProposalKind = 'adjust_bet' | 'spawn_idea' | 'escalate_risk' | 'archive_learning';

export interface IterationProposal {
  id: string;
  sourceProjectId: string;
  sourceTitle: string;
  kind: IterationProposalKind;
  title: string;
  rationale: string;
  targetHint: string;
  priority: number;
}

export interface IterationSummary {
  total: number;
  countByKind: Record<IterationProposalKind, number>;
  actionableCount: number;
}

export interface ReadinessScore {
  overall: number;
  recommendation: 'Ready for Project' | 'Need More Research' | 'Run Experiment First' | 'Do Not Proceed';
  dimensions: {
    evidenceStrength: number;
    assumptionConfidence: number;
    metricClarity: number;
    riskReadiness: number;
    knowledgeCoverage: number;
    scopeClarity: number;
  };
}

export interface ActionItem {
  id: string;
  title: string;
  riskLevel: RiskLevel;
  priority: Priority;
  status: ActionStatus;
  origin?: ActionOrigin;
}

export interface CognitiveDiff {
  id: string;
  title: string;
  type: Topic['change'];
  channelId: string;
  evidenceCount: number;
  confidence: number;
  suggestedAction: string;
}

export interface ProjectQualityGate {
  canCreateDraft: boolean;
  blockers: string[];
  knowledgeConflictRefs: string[];
  checks: Array<{
    label: string;
    passed: boolean;
  }>;
}

export interface ProjectInitiationTraceability {
  ideaId: string;
  opportunityId?: string;
  signalIds: string[];
  evidenceRefs: string[];
  agentResearchArtifactIds?: string[];
  hypothesisIds: string[];
  ontologyRefs: string[];
  knowledgeLinkIds: string[];
  knowledgeInteractionIds: string[];
}

export interface ProjectHypothesisLedgerItem {
  id: string;
  statement: string;
  status: AssumptionStatus | HypothesisStatus;
  evidenceRefs: string[];
  ontologyRefs: string[];
  ownerRole?: string;
}

export interface ProjectInitiationDecisionLogEntry {
  id: string;
  at: string;
  actor: string;
  decision: string;
  summary: string;
  sourceRefs: string[];
}

export type IdeaResearchDossierStatus = 'ready_for_human_review' | 'completed' | 'rejected';
export type IdeaResearchRecommendation =
  | 'proceed_to_project_package'
  | 'run_experiment_first'
  | 'needs_more_research'
  | 'do_not_proceed';

export type ResearchSkillCategory =
  | 'market_landscape'
  | 'hypothesis_generation'
  | 'evidence_review'
  | 'source_router'
  | 'counter_evidence'
  | 'feasibility_scorecard';

export type ResearchSkillAllowedTool =
  | 'internal_knowledge'
  | 'external_scan_digest'
  | 'human_review'
  | 'project_data'
  | 'ontology_context';

export interface ResearchSkillTemplate {
  id: string;
  name: string;
  category: ResearchSkillCategory;
  description: string;
  allowedTools: ResearchSkillAllowedTool[];
  riskLevel: RiskLevel;
  sourceSkillRefs: string[];
  workflow: string[];
  evaluationCriteria: string[];
  outputs: string[];
  safetyNotes: string[];
}

export interface ResearchPlaybookTemplate {
  id: string;
  title: string;
  summary: string;
  skillIds: string[];
  recommendedFor: string[];
  outputSections: string[];
  evaluationCriteria: string[];
  safetyNotes: string[];
}

export interface IdeaResearchSkillSnapshot {
  id: string;
  name: string;
  category: ResearchSkillCategory;
  description: string;
  allowedTools: ResearchSkillAllowedTool[];
  riskLevel: RiskLevel;
  sourceSkillRefs: string[];
  outputRefs: string[];
  evaluationCriteria: string[];
}

export interface IdeaResearchPlaybookSnapshot {
  id: string;
  title: string;
  summary: string;
  skillIds: string[];
  skillSnapshots: IdeaResearchSkillSnapshot[];
  outputSections: string[];
  evaluationCriteria: string[];
  sourceRefs: string[];
  safetyNotes: string[];
}

export interface IdeaResearchSignal {
  id: string;
  label: string;
  sourceType: 'idea_evidence' | 'knowledge_candidate' | 'cognitive_diff';
  strength: number;
}

export interface IdeaResearchDossier {
  id: string;
  ideaId: string;
  title: string;
  status: IdeaResearchDossierStatus;
  sourceChannelId: string;
  targetProjectPackageId: string;
  generatedAt: string;
  completedAt?: string;
  internalSignals: IdeaResearchSignal[];
  externalSignals: IdeaResearchSignal[];
  keyFindings: string[];
  researchQuestions: string[];
  suggestedExperiments: string[];
  feasibility: {
    score: number;
    recommendation: IdeaResearchRecommendation;
    rationale: string;
  };
  researchPlaybook?: IdeaResearchPlaybookSnapshot;
  projectPackageIntent: {
    canCreateDraft: boolean;
    blockers: string[];
    packageId: string;
  };
}

export type KnowledgeReviewStatus = 'auto_synced_temporary' | 'pending_human_review' | 'approved' | 'rejected';
export type KnowledgeCandidateOrigin = 'retrospective';
export type ProjectKnowledgeReturnKind = 'knowledge_proposal' | 'learning_archive' | 'ontocore_return';

export interface KnowledgeCandidate {
  id: string;
  type: 'CognitiveDiff' | 'IdeaRecord';
  title: string;
  summary: string;
  sourceChannelId: string;
  evidenceIds: string[];
  confidence: number;
  sensitivity: 'internal';
  reviewStatus: KnowledgeReviewStatus;
  targetZone: '临时区' | '候选区';
  /** 复盘知识回流写入的候选带 origin='retrospective'，用于回流到每日洞察且不参与频道摘要/知识包聚合。 */
  origin?: KnowledgeCandidateOrigin;
  /** 复盘回流候选携带的来源项目 id（稳定 id 从项目 id 派生，不用标题）。 */
  sourceProjectId?: string;
  /** 复盘回流的类别：知识提案 / 学习归档 / OntoCore 回流。 */
  returnKind?: ProjectKnowledgeReturnKind;
}

export type ContextSignalSeverity = 'info' | 'warning' | 'critical';
export type ContextSignalProjectionStatus = 'received';
export type ContextSnapshotProjectionStatus = 'created';
export type AgentFeedbackRating = 'useful' | 'incomplete' | 'incorrect' | 'unsafe' | 'other';
export type AgentRecommendationProposalStatus = 'candidate';
export type PersonalAgentWorkflowDraftSubmissionStatus = 'submitted_to_agent_management';

export interface ContextSignalProjection {
  actorId: string;
  channelId?: string;
  createdAt: string;
  id: string;
  idempotencyKey: string;
  metadata?: Record<string, unknown>;
  severity: ContextSignalSeverity;
  sourceRefs: string[];
  status: ContextSignalProjectionStatus;
  summary: string;
  title: string;
}

export interface ContextSnapshotProjection {
  actorId: string;
  channelId?: string;
  contextRefs: string[];
  createdAt: string;
  id: string;
  idempotencyKey: string;
  metadata?: Record<string, unknown>;
  sourceRefs: string[];
  status: ContextSnapshotProjectionStatus;
  summary: string;
  title: string;
}

export interface AgentFeedbackRecord {
  actorId: string;
  agentId: string;
  critique?: string;
  id: string;
  idempotencyKey: string;
  improvementSuggestion?: string;
  outputId: string;
  rating: AgentFeedbackRating;
  sessionId?: string;
  sourceRefs: string[];
  status: 'recorded';
  submittedAt: string;
}

export interface AgentRecommendationProposal {
  actorId: string;
  agentId: string;
  confidence: number;
  createdAt: string;
  id: string;
  idempotencyKey: string;
  reason: string;
  sourceRefs: string[];
  status: AgentRecommendationProposalStatus;
  targetScope: {
    channelIds: string[];
    roleIds?: string[];
    topicContext: string[];
  };
}

export interface PersonalAgentWorkflowDraftSubmissionReceipt {
  actorId: string;
  draftId: string;
  externalRecordId?: string;
  externalSystem: 'agent-management';
  id: string;
  idempotencyKey: string;
  note?: string;
  receiptId: string;
  sourceRefs: string[];
  status: PersonalAgentWorkflowDraftSubmissionStatus;
  submittedAt: string;
}

export interface AuditEvent {
  id: string;
  action:
    | 'action.approved'
    | 'action.rejected'
    | 'knowledge.approved'
    | 'knowledge.rejected'
    | 'knowledge.candidate_proposed'
    | 'knowledge.learning_archived'
    | 'knowledge.ontocore_return_requested'
    | 'project.submitted_for_approval'
    | 'project.submission_blocked'
    | 'project.approved'
    | 'project.approval_blocked'
    | 'project_dashboard.override_saved'
    | 'initiation_review.vote_cast'
    | 'handoff.sent'
    | 'handoff.blocked'
    | 'connector.accepted'
    | 'connector.failed'
    | 'connector.blocked'
    | 'connector.job_queued'
    | 'connector.job_succeeded'
    | 'connector.job_failed'
    | 'connector.job_retried'
    | 'connector.job_replayed'
    | 'connector.remediation_started'
    | 'connector.remediation_resolved'
    | 'connector.remediation_replayed'
    | 'backend_resource.mutation_failed'
    | 'agent_runtime.daily_summary'
    | 'agent_runtime.discussion_intervention'
    | 'agent_output.evaluated'
    | 'agent_output.recommended'
    | 'agent_output.improvement_suggested'
    | 'channel.ai_intervened'
    | 'channel.archived'
    | 'channel.auto_archived'
    | 'channel.created'
    | 'channel.external_collaboration_created'
    | 'channel.restored'
    | 'channel.ai_role_added'
    | 'channel.ai_role_updated'
    | 'channel.member_invited'
    | 'channel.member_invitation_accepted'
    | 'channel.member_invitation_rejected'
    | 'channel.member_invitation_revoked'
    | 'channel.member_role_updated'
    | 'channel.member_removed'
    | 'channel.message_deleted'
    | 'channel.message_edited'
    | 'channel.message_later_cleared'
    | 'channel.message_later_marked'
    | 'channel.message_reaction_added'
    | 'channel.message_reaction_removed'
    | 'channel.message_saved'
    | 'channel.message_unsaved'
    | 'channel.thread_followed'
    | 'channel.thread_read'
    | 'channel.thread_unfollowed'
    | 'huddle.notes_created'
    | 'huddle.list_item_generated'
    | 'huddle.opportunity_draft_created'
    | 'search.result_inserted_to_document'
    | 'search.result_list_item_created'
    | 'search.result_opportunity_created'
    | 'search.answer_generated'
    | 'search.subscription_created'
    | 'search.subscription_deleted'
    | 'search.subscription_paused'
    | 'search.subscription_resumed'
    | 'search.subscription_seen'
    | 'channel.notification_preference_updated'
    | 'channel_canvas.block_created'
    | 'channel_canvas.agent_draft_applied'
    | 'channel_canvas.action_packet_confirmed'
    | 'channel_canvas.action_packet_rejected'
    | 'channel_canvas.exported'
    | 'workspace.offline_mutations_replayed'
    | 'channel_list.item_created'
    | 'channel_list.item_updated'
    | 'channel_artifact.governance_discovery_recorded'
    | 'channel.message_sent'
    | 'cognitive_diff.created'
    | 'cognitive_diff.action_promoted'
    | 'cognitive_diff.idea_created'
    | 'governance.approval_approved'
    | 'governance.approval_rejected'
    | 'channel_knowledge.approved'
    | 'channel_knowledge.rejected'
    | 'external_source.created'
    | 'external_source.policy_approved'
    | 'external_source.policy_blocked'
    | 'external_scanner.source_blocked'
    | 'external_scanner.legal_review_required'
    | 'external_scanner.job_queued'
    | 'signal.manual_marked'
    | 'opportunity.created_from_signal'
    | 'opportunity.proposed'
    | 'opportunity.owner_assigned'
    | 'opportunity.research_requested'
    | 'opportunity.idea_created'
    | 'opportunity.dismissed'
    | 'opportunity.archived'
    | 'agent_research_artifact.accepted'
    | 'agent_research_artifact.acceptance_blocked'
    | 'agent_research_artifact.remediation_queued'
    | 'idea.discussion_extracted'
    | 'idea.owner_assigned'
    | 'idea_candidate.accepted'
    | 'idea_candidate.rejected'
    | 'validation_experiment.action_queued'
    | 'research_playbook_task.action_queued'
    | 'research_playbook_task.action_completed'
    | 'idea_research.completed'
    | 'work_order.approved'
    | 'work_order.started'
    | 'work_order.completed'
    | 'work_order.blocked'
    | 'learning.synced'
    | 'learning.impact_applied'
    | 'learning.action_promoted'
    | 'review_knowledge_intake.sync_requested'
    | 'workflow_template.intent_queued'
    | 'context_topic.created'
    | 'context_topic.subscription_added'
    | 'context_topic.subscription_error'
    | 'context_signal.received'
    | 'context_signal.linked'
    | 'context_snapshot.created'
    | 'agent.invoked'
    | 'agent.human_input_submitted'
    | 'agent.output.evaluated'
    | 'agent.improvement_suggested'
    | 'agent.recommended'
    | 'agent.evolution_signal.sent'
    | 'channel_workflow.generation_candidate_created'
    | 'channel_workflow.draft_saved'
    | 'channel_workflow.agent_node_completed'
    | 'channel_workflow.agent_management_receipt_received'
    | 'channel_workflow.agent_evaluation_collected'
    | 'channel_workflow.checkpoint_decided'
    | 'channel_workflow.external_action_submitted'
    | 'channel_workflow.external_receipt_received'
    | 'channel_workflow.form_submitted'
    | 'channel_workflow.output_routed'
    | 'channel_workflow.run_recorded'
    | 'channel_workflow.run_retried'
    | 'channel_workflow.event_batch_recorded'
    | 'channel_workflow.scheduled_batch_recorded'
    | 'personal_agent.draft_created'
    | 'personal_agent.test_run'
    | 'personal_agent.submitted'
    | 'personal_agent.external_receipt_received'
    | 'workflow_outbox.item_replayed'
    | 'knowledge.callback_received'
    | 'knowledge.callback_fanout_failed'
    | 'knowledge.callback_fanout_skipped'
    | 'knowledge.callback_fanout_succeeded'
    | 'knowledge.query_requested'
    | 'project_management.status_callback_received'
    | 'project_management.status_polling_run'
    | 'enterprise.permission_allowed'
    | 'enterprise.permission_denied';
  actor: string;
  targetId: string;
  targetType:
    | 'ActionItem'
    | 'KnowledgeCandidate'
    | 'ProjectInitiationPackage'
    | 'ProjectHandoffPayload'
    | 'ProjectManagementConnectorReceipt'
    | 'ProjectManagementConnectorJob'
    | 'ProductionWorkOrder'
    | 'WorkOrderLearningEntry'
    | 'Channel'
    | 'UserChannelPreference'
    | 'ChannelMessage'
    | 'ChannelThread'
    | 'ChannelCanvas'
    | 'ChannelCanvasBlock'
    | 'ChannelCanvasDocumentDiscussionMessage'
    | 'ChannelListItem'
    | 'ChannelHuddleNote'
    | 'ChannelWorkflowDraft'
    | 'ChannelWorkflowGenerationCandidate'
    | 'PersonalAgentWorkflowDraft'
    | 'PersonalAgentWorkflowDraftSubmission'
    | 'ChannelWorkflowRun'
    | 'ChannelWorkflowEvent'
    | 'ChannelWorkflowSchedule'
    | 'ContextTopic'
    | 'ContextTopicSubscription'
    | 'SignalHubSearchSubscription'
    | 'SignalHubSearchAnswer'
    | 'ContextSignalProjection'
    | 'ContextSnapshotProjection'
    | 'AgentInvocation'
    | 'AgentFeedbackRecord'
    | 'AgentRecommendationProposal'
    | 'AgentEvolutionSignal'
    | 'PersonalAgentWorkflowDraftTestRun'
    | 'PersonalAgentWorkflowDraftExternalReceipt'
    | 'CognitiveDiff'
    | 'ChannelMember'
    | 'ChannelKnowledgePacket'
    | 'ChannelIdeaCandidate'
    | 'IdeaRecord'
    | 'IdeaResearchDossier'
    | 'LearningLoopReview'
    | 'ExternalInformationSource'
    | 'ExternalScannerJob'
    | 'Signal'
    | 'Opportunity'
    | 'BackendResourceMutation'
    | 'KnowledgeInteractionRecord'
    | 'audit'
    | 'channel'
    | 'idea'
    | 'project_package'
    | 'project_dashboard'
    | 'connector'
    | 'connector_remediation'
    | 'scanner_source'
    | 'scanner_run'
    | 'approval'
    | 'knowledge_interaction'
    | 'enterprise_permission'
    | 'operations';
  summary: string;
  createdAt: string;
  channelId?: string;
  permissionScope?: string[];
  result?: string;
  sessionId?: string;
  sourceRefs?: string[];
  timestamp?: string;
  metadata?: Record<string, unknown>;
}

export type AgentRuntimeTaskKind = 'discussion_intervention' | 'daily_summary' | 'idea_research';
export type AgentRuntimeRunStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'blocked';
export type AgentRoleParticipationMode = Channel['aiMode'];

export interface AgentRoleTemplate {
  id: string;
  name: string;
  responsibility: string;
  defaultMode: AgentRoleParticipationMode;
  allowedTaskKinds: AgentRuntimeTaskKind[];
  maxRiskLevel: RiskLevel;
  primaryOutput: string;
  handoffTargets: string[];
  autonomyBoundary: string;
}

export type ManagedAgentSource = 'internal' | 'external';
export type ManagedAgentStatus = 'active' | 'paused';
export type AgentMemoryHorizon = 'medium' | 'long';

export interface AgentSkillDefinition {
  id: string;
  name: string;
  description: string;
  promptSnippet: string;
  allowedTaskKinds: AgentRuntimeTaskKind[];
  sourceRefs: string[];
}

export interface AgentMemoryRecord {
  id: string;
  agentId: string;
  channelId?: string;
  ideaId?: string;
  horizon: AgentMemoryHorizon;
  summary: string;
  sourceRefs: string[];
  importance: number;
  createdAt: string;
  updatedAt: string;
}

export interface ManagedAgentContextPolicy {
  includeChannelMessages: boolean;
  includeMemories: boolean;
  maxMessages: number;
  memoryHorizons: AgentMemoryHorizon[];
  sourceRefs: string[];
}

export interface ManagedAgentMemoryPolicy {
  enabled: boolean;
  writeHorizon: AgentMemoryHorizon | 'both';
  longTermImportanceThreshold: number;
  maxRecords: number;
}

export interface ManagedAgentDefinition {
  credentialRef?: string;
  contextPolicy?: ManagedAgentContextPolicy;
  endpoint?: string;
  id: string;
  memoryPolicy?: ManagedAgentMemoryPolicy;
  mode: AgentRoleParticipationMode;
  name: string;
  promptTemplate?: string;
  responsibility: string;
  scope: string;
  skillIds?: string[];
  source: ManagedAgentSource;
  status: ManagedAgentStatus;
  templateName: string;
}

export interface AgentTraceToolCall {
  toolName: string;
  status: 'planned' | 'succeeded' | 'failed' | 'blocked';
  latencyMs?: number;
}

export interface AgentTrace {
  id: string;
  runId: string;
  roleTemplateId: string;
  agentRole: string;
  triggerType: AgentRuntimeTaskKind;
  triggerObjectId: string;
  channelId?: string;
  ideaId?: string;
  inputRefs: string[];
  toolCalls: AgentTraceToolCall[];
  outputRefs: string[];
  riskLevel: RiskLevel;
  approvalStatus: AgentRuntimeRun['approvalStatus'];
  status: AgentRuntimeRunStatus;
  startedAt: string;
  completedAt?: string;
  policy: {
    participationMode: AgentRoleParticipationMode;
    maxRiskLevel: RiskLevel;
    requiresApproval: boolean;
    evidenceRequired: boolean;
  };
  handoffMetadata: {
    targetRole?: string;
    nextAction: string;
    outputSummary: string;
  };
}

export interface AgentTraceProjection {
  total: number;
  byRole: Record<string, number>;
  highRiskCount: number;
  approvalRequiredCount: number;
  latestTraceId?: string;
  traces: AgentTrace[];
}

export interface AgentRuntimeResearchArtifact {
  id: string;
  taskId?: string;
  playbookId?: string;
  skillId?: string;
  title: string;
  summary: string;
  findings: string[];
  evidenceRefs: string[];
  riskSignals: string[];
  nextActions: string[];
  confidence: number;
}

export type ResearchArtifactQualityDimensionKey =
  | 'source_coverage'
  | 'method_alignment'
  | 'counter_evidence'
  | 'actionability';

export interface ResearchArtifactQualityDimension {
  key: ResearchArtifactQualityDimensionKey;
  label: string;
  score: number;
  status: 'pass' | 'attention' | 'blocker';
  rationale: string;
}

export interface ResearchArtifactQualityScorecard {
  artifactId: string;
  overall: number;
  gate: 'ready_for_human_review' | 'needs_more_evidence' | 'requires_counter_evidence';
  gateLabel: string;
  dimensions: ResearchArtifactQualityDimension[];
  blockers: string[];
  reviewNotes: string[];
}

export interface AgentRuntimeRun {
  id: string;
  taskKind: AgentRuntimeTaskKind;
  actor: string;
  requestedBy?: string;
  status: AgentRuntimeRunStatus;
  startedAt: string;
  completedAt?: string;
  channelId?: string;
  ideaId?: string;
  inputRefs: string[];
  outputRefs: string[];
  outputSummary?: string;
  researchArtifacts?: AgentRuntimeResearchArtifact[];
  auditEventId?: string;
  riskLevel: RiskLevel;
  approvalStatus: 'not_required' | 'pending' | 'approved' | 'rejected';
  error?: string;
}

export interface AiEventPanelState {
  isVisible: boolean;
  triggerCount: number;
  latestEvent?: AuditEvent;
}

export type AiEventPanelPrimaryView =
  | 'channels'
  | 'actions'
  | 'ideas'
  | 'knowledge'
  | 'package'
  | 'pipeline'
  | 'workOrders'
  | 'jobs'
  | 'review';

export interface AiEventPanelContext {
  sourceLabel: string;
  primaryActionLabel: string;
  primaryView: AiEventPanelPrimaryView;
  primarySmartLink?: ChannelSmartLinkKey;
  rationale: string;
}

export interface TransitionResult<T> {
  item: T;
  auditEvent: AuditEvent;
}

export interface IdeaResearchCompletionResult extends TransitionResult<IdeaResearchDossier> {
  idea: IdeaRecord;
}

export interface ProjectInitiationPackage {
  packageId: string;
  ideaId: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'rejected';
  projectType: IdeaRecord['productType'];
  summary: {
    title: string;
    oneLiner: string;
    readinessScore: number;
    recommendation: ReadinessScore['recommendation'];
  };
  assumptions: Array<{
    id: string;
    statement: string;
    status: AssumptionStatus;
  }>;
  risks: Array<{
    id: string;
    description: string;
  }>;
  successMetrics: string[];
  knowledgeLinks: Array<{
    id: string;
    usage: 'supports_problem_definition';
  }>;
  traceability: ProjectInitiationTraceability;
  hypothesisLedger: ProjectHypothesisLedgerItem[];
  evidenceGraph: EvidenceGraph;
  decisionLog: ProjectInitiationDecisionLogEntry[];
}

export type ProductionPipelineLifecycle =
  | 'needs_project_approval'
  | 'waiting_project_approval'
  | 'ready_for_production'
  | 'blocked';

export type ProductionStageGateStatus = 'passed' | 'pending_human' | 'blocked' | 'not_started';

export interface ProductionTask {
  id: string;
  title: string;
  ownerRole: string;
  objective: string;
  acceptanceCriteria: string[];
  linkedAssumptionIds: string[];
  linkedRiskIds: string[];
  linkedKnowledgeIds: string[];
  successMetric?: string;
}

export interface ProductionWorkstream {
  id: string;
  name: string;
  objective: string;
  tasks: ProductionTask[];
}

export interface ProductionStageGate {
  id: string;
  name: string;
  status: ProductionStageGateStatus;
  criteria: string[];
}

export interface ProductionPipeline {
  id: string;
  projectPackageId: string;
  projectTitle: string;
  lifecycle: ProductionPipelineLifecycle;
  projectType: ProjectInitiationPackage['projectType'];
  handoffTarget: 'project-management-system';
  workstreams: ProductionWorkstream[];
  stageGates: ProductionStageGate[];
}

export type ProductionWorkOrderStatus = 'blocked' | 'awaiting_human' | 'ready' | 'running' | 'completed';
export type ProductionWorkOrderAutonomyLevel = 'L1_assist' | 'L2_execute_with_review' | 'L3_autonomous';
export type ProductionWorkOrderTransition = 'approve' | 'start' | 'complete';

export interface ProductionWorkOrderArtifact {
  id: string;
  title: string;
  status: 'pending' | 'accepted';
}

export interface ProductionWorkOrder {
  id: string;
  pipelineId: string;
  taskId: string;
  workstreamName: string;
  title: string;
  objective: string;
  agentRole: string;
  ownerRole: string;
  status: ProductionWorkOrderStatus;
  autonomyLevel: ProductionWorkOrderAutonomyLevel;
  requiresHumanApproval: boolean;
  expectedArtifacts: ProductionWorkOrderArtifact[];
  linkedAssumptionIds: string[];
  linkedRiskIds: string[];
  linkedKnowledgeIds: string[];
  successMetric?: string;
  blockedReason?: string;
}

export interface ProductionWorkOrderSummary {
  total: number;
  blocked: number;
  awaitingHuman: number;
  ready: number;
  running: number;
  completed: number;
  approvalRequired: number;
}

export type ProductionActivationStatus = 'blocked' | 'ready_to_launch' | 'in_execution';
export type ProductionCapabilityNodeType =
  | 'agent_capability'
  | 'knowledge_constraint'
  | 'risk_control'
  | 'data_metric';
export type ProductionLaunchStepStatus = 'blocked' | 'ready' | 'waiting_human' | 'running' | 'completed';

export interface ProductionCapabilityNode {
  id: string;
  type: ProductionCapabilityNodeType;
  label: string;
  sourceRefs: string[];
  downstreamWorkOrderIds: string[];
}

export interface ProductionLaunchStep {
  id: string;
  title: string;
  ownerRole: string;
  status: ProductionLaunchStepStatus;
  workOrderId: string;
  autonomyLevel: ProductionWorkOrderAutonomyLevel;
}

export interface ProductionActivationPlan {
  id: string;
  pipelineId: string;
  projectPackageId: string;
  status: ProductionActivationStatus;
  readiness: {
    canLaunch: boolean;
    blockers: string[];
  };
  autonomySummary: {
    l1Assist: number;
    l2Review: number;
    l3Autonomous: number;
    humanApprovalRequired: number;
  };
  capabilityNodes: ProductionCapabilityNode[];
  launchSequence: ProductionLaunchStep[];
}

export type WorkOrderLearningType =
  | 'assumption_validation'
  | 'knowledge_application'
  | 'risk_mitigation'
  | 'metric_observation'
  | 'execution_pattern';

export type WorkOrderLearningSyncStatus = 'ready_to_sync' | 'synced';
export type WorkOrderLearningTargetZone = '证据库' | '模式库' | '风险库' | '指标库' | '经验库';

export interface WorkOrderLearningEntry {
  id: string;
  workOrderId: string;
  pipelineId: string;
  taskId: string;
  type: WorkOrderLearningType;
  title: string;
  summary: string;
  targetKnowledgeZone: WorkOrderLearningTargetZone;
  syncStatus: WorkOrderLearningSyncStatus;
  sourceArtifactIds: string[];
  confidence: number;
  recommendedNextAction: string;
  traceability: {
    assumptionIds: string[];
    riskIds: string[];
    knowledgeIds: string[];
    successMetric?: string;
  };
  syncedAt?: string;
}

export interface WorkOrderLearningSummary {
  total: number;
  readyToSync: number;
  synced: number;
  byTargetZone: Record<WorkOrderLearningTargetZone, number>;
}

export type LearningLoopStatus = 'collecting' | 'ready_for_review' | 'closed_loop';
export type LearningLoopMetricSignalStatus = 'needs_data' | 'tracking';

export interface LearningLoopMetricSignal {
  id: string;
  label: string;
  status: LearningLoopMetricSignalStatus;
  confidence: number;
  sourceLearningEntryId?: string;
}

export interface LearningLoopSignal {
  id: string;
  title: string;
  targetKnowledgeZone: WorkOrderLearningTargetZone;
  confidence: number;
  sourceLearningEntryId: string;
  recommendedNextAction: string;
}

export interface LearningReviewAction {
  id: string;
  title: string;
  priority: Priority;
  riskLevel: RiskLevel;
  sourceLearningEntryId: string;
  rationale: string;
}

export type LearningLoopKnowledgeSyncStatus = 'not_started' | 'ready_to_sync' | 'partially_synced' | 'synced';

export interface LearningLoopKnowledgeSyncSummary {
  status: LearningLoopKnowledgeSyncStatus;
  readyCount: number;
  syncedCount: number;
  targetZones: WorkOrderLearningTargetZone[];
}

export interface LearningLoopFailurePattern {
  id: string;
  title: string;
  severity: RiskLevel;
  sourceRefs: string[];
  recommendedAction: string;
}

export interface LearningLoopReusablePattern {
  id: string;
  title: string;
  targetKnowledgeZone: WorkOrderLearningTargetZone;
  confidence: number;
  sourceRefs: string[];
  recommendedAction: string;
}

export interface LearningLoopReview {
  id: string;
  projectTitle: string;
  status: LearningLoopStatus;
  healthScore: number;
  totalLearningEntries: number;
  syncedLearningEntries: number;
  narrative: string;
  metricSignals: LearningLoopMetricSignal[];
  signals: LearningLoopSignal[];
  suggestedActions: LearningReviewAction[];
  knowledgeSync: LearningLoopKnowledgeSyncSummary;
  failurePatterns: LearningLoopFailurePattern[];
  reusablePatterns: LearningLoopReusablePattern[];
}

export type ProductionSystemStatus = 'not_started' | 'launched' | 'measuring' | 'needs_review';

export interface ProductionMetricValue {
  metric: string;
  baseline: number;
  current: number;
  target: number;
  unit: string;
  trend: 'up' | 'flat' | 'down';
  achieved: boolean;
}

export interface ProductionSystemStatusRecord {
  id: string;
  ideaId: string;
  projectPackageId: string;
  pipelineId: string;
  sourceSystem: ProjectManagementTargetSystem | 'manual';
  status: ProductionSystemStatus;
  externalProjectId?: string;
  releasedAt?: string;
  taskCompletionRate: number;
  documentCompletionRate: number;
  metricValues: ProductionMetricValue[];
}

export type PostLaunchAnalysisStatus = 'waiting_for_launch' | 'collecting_data' | 'ready_for_review';

export interface PostLaunchMetricModel {
  id: string;
  metric: string;
  ontologyRefs: string[];
  eventName: string;
  databaseTable: string;
  databaseField: string;
  sql: string;
  baseline: number;
  current: number;
  target: number;
  achieved: boolean;
  interpretation: string;
}

export interface PostLaunchAnalysisModel {
  id: string;
  sourceStatusRecordId: string;
  projectTitle: string;
  status: PostLaunchAnalysisStatus;
  overallAchievementRate: number;
  summary: string;
  recommendedReviewFocus: string[];
  metricModels: PostLaunchMetricModel[];
}

export type PostLaunchReviewSessionStatus = 'scheduled' | 'ready_for_knowledge_intake';
export type PostLaunchReviewParticipantType = 'human' | 'ai';

export interface PostLaunchReviewParticipant {
  name: string;
  role: string;
  type: PostLaunchReviewParticipantType;
}

export interface PostLaunchReviewSession {
  id: string;
  title: string;
  status: PostLaunchReviewSessionStatus;
  analysisModelId: string;
  sourceLearningLoopId: string;
  participants: PostLaunchReviewParticipant[];
  agenda: string[];
  decisions: string[];
  knowledgeIntakePackageId: string;
}

export interface ReviewKnowledgeIntakeArtifact {
  id: string;
  title: string;
  targetZone: WorkOrderLearningTargetZone;
  summary: string;
  sourceRefs: string[];
  confidence: number;
}

export interface ReviewKnowledgeIntakePackage {
  id: string;
  sourceReviewSessionId: string;
  targetKnowledgeBase: 'Knowledge OS';
  status: 'ready_for_sync';
  artifacts: ReviewKnowledgeIntakeArtifact[];
  ontologyUpdates: string[];
  methodologyUpdates: string[];
}

export type ProjectHandoffStatus = 'blocked' | 'ready' | 'sent';

export interface ProjectHandoffWorkItem {
  externalKey: string;
  title: string;
  description: string;
  parentWorkstreamName: string;
  ownerRole: string;
  acceptanceCriteria: string[];
  externalStatus: 'todo';
  labels: string[];
  traceability: {
    projectPackageId: string;
    pipelineId: string;
    ideaId?: string;
    opportunityId?: string;
    signalIds?: string[];
    evidenceRefs?: string[];
    agentResearchArtifactIds?: string[];
    hypothesisIds?: string[];
    ontologyRefs?: string[];
    knowledgeInteractionIds?: string[];
    assumptionIds: string[];
    riskIds: string[];
    knowledgeIds: string[];
    successMetric?: string;
  };
}

export interface ProjectHandoffStageGate {
  externalKey: string;
  name: string;
  status: ProductionStageGateStatus;
  criteria: string[];
}

export type ProjectHandoffDocumentKind = 'project_page' | 'requirement_doc' | 'design_doc';

export interface ProjectHandoffDocument {
  externalKey: string;
  kind: ProjectHandoffDocumentKind;
  title: string;
  body: string;
  labels: string[];
  traceability: {
    ideaId: string;
    opportunityId?: string;
    projectPackageId: string;
    pipelineId: string;
    signalIds: string[];
    evidenceRefs: string[];
    agentResearchArtifactIds?: string[];
    hypothesisIds: string[];
    ontologyRefs: string[];
    knowledgeInteractionIds: string[];
    assumptionIds: string[];
    riskIds: string[];
    knowledgeIds: string[];
    successMetrics: string[];
  };
}

export interface ProjectHandoffPayload {
  id: string;
  sourceSystem: 'cognitive-os';
  targetSystem: 'project-management-system';
  status: ProjectHandoffStatus;
  blockedReason?: string;
  project: {
    externalKey: string;
    title: string;
    summary: string;
    projectType: ProjectInitiationPackage['projectType'];
    readinessScore: number;
  };
  workItems: ProjectHandoffWorkItem[];
  stageGates: ProjectHandoffStageGate[];
  documents: ProjectHandoffDocument[];
}

export type ProjectManagementTargetSystem = 'generic' | 'plane' | 'linear' | 'jira' | 'feishu';

export type ProjectManagementConnectorAuthMode = 'none' | 'api_token' | 'oauth_app';
export type ProjectManagementConnectorMode = 'mock' | 'live';
export type ProjectManagementConnectorReadinessStatus = 'ready' | 'mock_only' | 'not_configured' | 'disabled';

export interface ProjectManagementConnectorDefinition {
  targetSystem: ProjectManagementTargetSystem;
  displayName: string;
  authMode: ProjectManagementConnectorAuthMode;
  requiredSecrets: string[];
  defaultEndpoint: string;
  supportsRetry: boolean;
  supportsDryRun: boolean;
  enabledByDefault: boolean;
  terminology: {
    project: string;
    workItem: string;
    document: string;
    page?: string;
    requirement?: string;
    design?: string;
  };
}

export interface ProjectManagementConnectorConfig {
  targetSystem: ProjectManagementTargetSystem;
  enabled: boolean;
  mode: ProjectManagementConnectorMode;
  configuredSecrets: string[];
  ownerRole: string;
  lastValidatedAt?: string;
  jira?: {
    authMode: 'api_token' | 'oauth_app' | 'pat';
    deploymentKind: 'cloud' | 'data_center';
    fieldMap: {
      epicLink?: string;
      epicName?: string;
      labels?: string;
      sourceId?: string;
      traceability?: string;
    };
    issueTypeMap: {
      epic: string;
      subtask: string;
      workItem: string;
    };
    secretRefs: {
      apiToken?: string;
      baseUrl?: string;
      bearerToken?: string;
      cloudId?: string;
      email?: string;
      personalAccessToken?: string;
      projectKey?: string;
      webhookSecret?: string;
    };
  };
}

export interface ProjectManagementConnectorReadiness {
  targetSystem: ProjectManagementTargetSystem;
  displayName: string;
  mode: ProjectManagementConnectorMode;
  status: ProjectManagementConnectorReadinessStatus;
  canRunLive: boolean;
  canRunMock: boolean;
  missingSecrets: string[];
  summary: string;
}

export interface ProjectManagementAdapterItem {
  externalKey: string;
  title: string;
  body: string;
  status: string;
  labels: string[];
  fields: Record<string, string | number | string[]>;
  traceability: ProjectHandoffWorkItem['traceability'];
}

export interface ProjectManagementAdapterDocument {
  externalKey: string;
  targetKind: string;
  title: string;
  body: string;
  labels: string[];
  fields: Record<string, string | number | string[]>;
  traceability: ProjectHandoffDocument['traceability'];
}

export interface ProjectManagementAdapterPayload {
  id: string;
  sourceHandoffId: string;
  targetSystem: ProjectManagementTargetSystem;
  displayName: string;
  status: ProjectHandoffStatus;
  project: {
    key: string;
    name: string;
    description: string;
    fields: Record<string, string | number | string[]>;
  };
  items: ProjectManagementAdapterItem[];
  stageGates: ProjectHandoffStageGate[];
  documents: ProjectManagementAdapterDocument[];
}

export interface ProjectManagementConnectorRequest {
  id: string;
  adapterPayloadId: string;
  sourceHandoffId: string;
  targetSystem: ProjectManagementTargetSystem;
  idempotencyKey: string;
  method: 'POST';
  endpoint: string;
  attempt: number;
  body: ProjectManagementAdapterPayload;
}

export type ProjectManagementConnectorReceiptStatus = 'accepted' | 'blocked' | 'failed';

export interface ProjectManagementConnectorReceipt {
  id: string;
  requestId: string;
  adapterPayloadId: string;
  targetSystem: ProjectManagementTargetSystem;
  status: ProjectManagementConnectorReceiptStatus;
  idempotencyKey: string;
  attempt: number;
  submittedAt: string;
  requestedBy?: string;
  serviceAccountId?: string;
  externalProjectId?: string;
  externalItemIds: Array<{
    externalKey: string;
    externalId: string;
  }>;
  externalDocumentIds: Array<{
    externalKey: string;
    externalId: string;
  }>;
  errorCode?: string;
  errorMessage?: string;
  retryAfterSeconds?: number;
}

export type ProjectManagementConnectorJobStatus =
  | 'queued'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'blocked'
  | 'dead_letter';

export interface ProjectManagementConnectorJob {
  id: string;
  requestId: string;
  adapterPayloadId: string;
  targetSystem: ProjectManagementTargetSystem;
  status: ProjectManagementConnectorJobStatus;
  attempt: number;
  maxAttempts: number;
  idempotencyKey: string;
  queuedAt: string;
  updatedAt: string;
  claimedAt?: string;
  claimedBy?: string;
  leaseExpiresAt?: string;
  nextRunAt?: string;
  deadLetteredAt?: string;
  retryable: boolean;
  receipt?: ProjectManagementConnectorReceipt;
  lastErrorCode?: string;
  lastErrorMessage?: string;
  blockedReason?: {
    code: string;
    message: string;
  };
  previousStatus?: ProjectManagementConnectorJobStatus;
  replayCount?: number;
  replayedAt?: string;
  replayedBy?: string;
  replayReason?: string;
}

export interface ProjectManagementConnectorJobSummary {
  total: number;
  queued: number;
  running: number;
  succeeded: number;
  failed: number;
  blocked: number;
  deadLetter: number;
  retryable: number;
  nextRetryAt?: string;
}

export type ConnectorRemediationKind =
  | 'fix_configuration'
  | 'fix_auth'
  | 'wait_rate_limit'
  | 'repair_data'
  | 'manual_reconcile'
  | 'retry_external'
  | 'human_review';

export type ConnectorRemediationStatus = 'started' | 'resolved' | 'replayed';

export interface ConnectorRemediationRecord {
  id: string;
  jobId: string;
  adapterPayloadId: string;
  targetSystem: ProjectManagementTargetSystem;
  errorCode?: string;
  errorClassLabel: string;
  remediationKind: ConnectorRemediationKind;
  remediationLabel: string;
  remediationDetail: string;
  status: ConnectorRemediationStatus;
  actor: string;
  reason: string;
  createdAt: string;
  updatedAt: string;
  auditEventIds: string[];
  replayTriggered?: boolean;
  replayJobStatus?: ProjectManagementConnectorJobStatus;
}

export interface BackendWorkerWorkspaceResult {
  workspaceId: string;
  outboxProcessedCount: number;
  connectorProcessedCount: number;
  connectorSucceededCount: number;
  connectorFailedCount: number;
}

export interface BackendWorkerCycleRun {
  id: string;
  triggeredBy: string;
  startedAt: string;
  completedAt: string;
  workspaceCount: number;
  outboxProcessedCount: number;
  connectorProcessedCount: number;
  connectorSucceededCount: number;
  connectorFailedCount: number;
  workspaceResults: BackendWorkerWorkspaceResult[];
}

export type ConnectorWorkerRunStatus = 'idle' | 'completed' | 'completed_with_errors';

export interface ConnectorWorkerRunJobResult {
  jobId: string;
  requestId: string;
  targetSystem: ProjectManagementTargetSystem;
  status: ProjectManagementConnectorJobStatus;
  receiptId?: string;
  errorCode?: string;
  errorMessage?: string;
}

export interface ConnectorWorkerRun {
  id: string;
  workerId: string;
  status: ConnectorWorkerRunStatus;
  startedAt: string;
  completedAt: string;
  heartbeatAt?: string;
  leaseExpiresAt?: string;
  claimedCount: number;
  processedCount: number;
  succeededCount: number;
  failedCount: number;
  blockedCount: number;
  deadLetterCount: number;
  retryScheduledCount?: number;
  queueDepthAtStart?: number;
  queueDepthAtEnd?: number;
  jobResults: ConnectorWorkerRunJobResult[];
}
