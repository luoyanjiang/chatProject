import {
  createCognitiveOsMockApi,
  createInitialCognitiveOsSnapshot,
  normalizeCognitiveOsSnapshot,
  type CognitiveOsMockApi,
  type CognitiveOsSnapshot,
  type SnapshotStorage,
} from './mockApi';
import type { WorkflowEffect } from './workflowCommands';
import type { ResearchPlaybookTask } from './researchPlaybooks';
import type { ExperimentCard } from './validationLab';
import type { WorkflowOutboxItem, WorkflowOutboxWorkerRun } from './workflowOutbox';
import type { ChannelWorkflowCommandId } from './channelWorkflowCommands';
import type { AdminApprovalToken } from './identityAccess';
import type { BackendResourceMutationBatchReceipt } from './backendResourceMutations';
import type { EnterpriseRoleBinding } from './enterpriseAccess';
import type { InnovationOperationsReadModel, WorkerOperationsOverview } from './workerOperations';
import type { KnowledgePlatformCallback } from './knowledgePlatformContract';
import type { ProjectManagementStatusCallback } from './projectManagementStatusCallback';
import type { ChannelThreadReadReceiptEvent } from './readReceiptEvents';
import type { ConnectorRemediationActionOptions } from './connectorRemediation';
import type {
  SignalHubSearchAnswerReadModelRequest,
  SignalHubSearchAnswerReadModelResponse,
} from './signalHubSearchAnswerReadModel';
import type { ChannelNotificationLevel, UserChannelPreference } from './workspaceNavigation';
import type { DocumentAgentBusinessContext } from './documentAgentBusinessContext';
import type { PersonalAgentWorkflowDraft, PersonalAgentWorkflowDraftValidationError } from './channelWorkflowDrafts';
import type {
  WorkflowGenerationCandidate,
  WorkflowGenerationRiskSummary,
  WorkflowGenerationValidationIssue,
} from './workflowGeneration';
import type {
  AgentModelDryRunRequest,
  AgentModelDryRunResult,
  AgentModelProviderCatalogItem,
  AgentModelRoute,
  AgentModelServiceCredential,
} from './agentModelSettings';
import type {
  AuditEvent,
  AgentFeedbackRating,
  AgentFeedbackRecord,
  AgentMemoryRecord,
  AgentRecommendationProposal,
  AgentRuntimeResearchArtifact,
  AgentRuntimeRun,
  AgentSkillDefinition,
  AgentTrace,
  ActionItem,
  BackendWorkerCycleRun,
  Channel,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelHuddleNote,
  ChannelKnowledgePacket,
  ChannelList,
  ChannelListItem,
  ChannelWorkflowDraft,
  ChannelWorkflowFormResponse,
  ChannelWorkflowRun,
  ChannelWorkflowRunStatus,
  ChannelWorkflowScheduleConfig,
  ChannelWorkflowStepDetail,
  ChannelMember,
  ChannelMessage,
  ChannelMessageAttachmentInput,
  ChannelPinnedItem,
  ChannelSection,
  ChannelThread,
  ConnectorWorkerRun,
  ConnectorRemediationRecord,
  ContextSignalProjection,
  ContextSignalSeverity,
  ContextSnapshotProjection,
  CognitiveDiff,
  ExternalInformationScanRun,
  ExternalInformationSource,
  ExternalScannerJob,
  IdeaRecord,
  IdeaResearchDossier,
  KnowledgeInteractionRecord,
  KnowledgeCandidate,
  ManagedAgentDefinition,
  Opportunity,
  PersonalAgentWorkflowDraftSubmissionReceipt,
  PostLaunchAnalysisModel,
  PostLaunchReviewSession,
  ProductionWorkOrder,
  ProductionPipeline,
  ProductionSystemStatusRecord,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
  ReviewKnowledgeIntakePackage,
  Signal,
  SignalHubNotificationDeliveryIntent,
  SignalHubNotificationDeliveryReceipt,
  WorkOrderLearningEntry,
  ProductionWorkOrderTransition,
} from './types';
import { readJson, writeJson } from './backendHttp';
import {
  defaultWorkspaceId,
  snapshotPath,
  trimTrailingSlash,
} from './backendApiPaths';

export { createCognitiveOsBackendCommandApi } from './backendCommandApiClient';
export { createCognitiveOsBackendResourceApi } from './backendResourceApiClient';

export interface CognitiveOsBackendApiOptions {
  baseUrl: string;
  workspaceId?: string;
  fetchFn?: typeof fetch;
}

export interface CognitiveOsClientApiOptions {
  backendBaseUrl?: string;
  workspaceId?: string;
  storage?: SnapshotStorage;
  now?: () => string;
  fetchFn?: typeof fetch;
}

export type CognitiveOsBackendWorkflowCommand =
  | {
      type: 'approved_action_idea_promotion';
      actionId: string;
      actor?: string;
    }
  | {
      type: 'idea_owner_assignment';
      ideaId: string;
      ownerMemberId: string;
      actor?: string;
    }
  | {
      type: 'action_decision';
      actionId: string;
      channelId?: string;
      decision: 'approve' | 'reject';
      actor?: string;
    }
  | {
      type: 'channel_knowledge_packet_review';
      channelId: string;
      decision: 'approve' | 'reject';
      actor?: string;
    }
  | {
      type: 'channel_idea_candidate_review';
      channelId: string;
      decision: 'accept' | 'reject';
      actor?: string;
    }
  | {
      type: 'validation_experiment_action_queue';
      ideaId: string;
      card: ExperimentCard;
      actor?: string;
    }
  | {
      type: 'research_playbook_task_action_queue';
      ideaId: string;
      task: ResearchPlaybookTask;
      actor?: string;
    }
  | {
      type: 'agent_research_artifact_acceptance';
      ideaId: string;
      runId: string;
      artifact: AgentRuntimeResearchArtifact;
      actor?: string;
    }
  | {
      type: 'idea_research_complete';
      ideaId: string;
      actor?: string;
    }
  | {
      type: 'project_submit';
      ideaId: string;
      actor?: string;
    }
  | {
      type: 'project_approve';
      ideaId: string;
      approvalToken?: string;
      actor?: string;
      targetSystem?: ProjectManagementTargetSystem;
    }
  | {
      type: 'work_order_transition';
      ideaId: string;
      workOrderId: string;
      transition: ProductionWorkOrderTransition;
      actor?: string;
    }
  | {
      type: 'learning_sync';
      ideaId: string;
      learningEntryId: string;
      actor?: string;
    }
  | {
      type: 'learning_impact';
      ideaId: string;
      actor?: string;
      targetSystem?: ProjectManagementTargetSystem;
    }
  | {
      type: 'review_knowledge_intake_sync';
      ideaId: string;
      actor?: string;
      targetSystem?: ProjectManagementTargetSystem;
    }
  | {
      type: 'knowledge_platform_callback';
      actor?: string;
      callback: KnowledgePlatformCallback;
    }
  | {
      type: 'project_management_status_callback';
      actor?: string;
      callback: ProjectManagementStatusCallback;
    };

export interface CognitiveOsBackendWorkflowCommandResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  effects: WorkflowEffect[];
  idempotentReplay?: boolean;
  outboxItems: WorkflowOutboxItem[];
}

export interface CognitiveOsBackendConnectorJobRunResponse {
  snapshot: CognitiveOsSnapshot;
  job: ProjectManagementConnectorJob;
  receipt: ProjectManagementConnectorReceipt;
  auditEvent: AuditEvent;
}

export interface CognitiveOsBackendConnectorRemediationResponse {
  snapshot: CognitiveOsSnapshot;
  record: ConnectorRemediationRecord;
  auditEvents: AuditEvent[];
  job?: ProjectManagementConnectorJob;
}

export interface CognitiveOsBackendWorkflowOutboxRetryResponse {
  auditEvent: AuditEvent;
  item: WorkflowOutboxItem;
}

export interface CognitiveOsBackendAgentRuntimeRunResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  agentRun: AgentRuntimeRun;
  createdMessages: ChannelMessage[];
}

export interface CognitiveOsBackendDocumentAgentDraftRequest {
  /**
   * 业务上下文回喂包（优先级排名 / 证据强度 / OntoCore 实体 / 复盘学习）。
   * 为空时省略，服务端提示词与不带业务上下文时逐字节一致。
   */
  businessContext?: DocumentAgentBusinessContext;
  collaborators?: Array<{
    focus?: string;
    label: string;
    type: 'agent' | 'user';
  }>;
  conversationMessages?: Array<{
    content: string;
    role: 'assistant' | 'user';
  }>;
  contextBlocks: Array<{
    body: string;
    title: string;
  }>;
  documentTitle: string;
  roleFocus: string;
  roleLabel: string;
  userPrompt: string;
}

export interface CognitiveOsBackendDocumentAgentDraftResponse {
  content: string;
  model: string;
  provider: 'openai';
}

/**
 * 战略层「AI 建议」请求：把某场景（战略拆解 / 可行性 / 迭代）「可判定模型」已算出的结论
 * （items，有界）+ 场景说明 + 可选业务上下文回喂给复用既有 OpenAI 基座的场景建议服务端。
 * 未配置 API key / chatCompletionsUrl 时服务端返回 503，客户端据此优雅回退到本地规则建议。
 */
export interface CognitiveOsBackendScenarioAdviceRequest {
  businessContext?: DocumentAgentBusinessContext;
  contextSummary: string;
  items: Array<{
    detail?: string;
    metrics?: string[];
    title: string;
  }>;
  scenario: 'strategy' | 'feasibility' | 'iteration';
}

export interface CognitiveOsBackendScenarioAdviceResponse {
  advice: string;
  model: string;
  provider: 'openai' | 'openai-compatible-chat';
}

export interface SignalHubLocalContractReceipt {
  id: string;
  idempotencyKey?: string;
  localRecordId: string;
  status: 'stored';
}

export interface CognitiveOsBackendContextSignalRequest {
  actorId: string;
  channelId?: string;
  idempotencyKey?: string;
  metadata?: Record<string, unknown>;
  severity?: ContextSignalSeverity;
  sourceRefs: string[];
  summary: string;
  title: string;
}

export interface CognitiveOsBackendContextSnapshotRequest {
  actorId: string;
  channelId?: string;
  contextRefs?: string[];
  idempotencyKey?: string;
  metadata?: Record<string, unknown>;
  sourceRefs: string[];
  summary: string;
  title: string;
}

export interface CognitiveOsBackendAgentFeedbackRequest {
  actorId: string;
  critique?: string;
  idempotencyKey?: string;
  improvementSuggestion?: string;
  outputId: string;
  rating: AgentFeedbackRating;
  sessionId?: string;
  sourceRefs: string[];
}

export interface CognitiveOsBackendAgentRecommendationRequest {
  actorId: string;
  confidence: number;
  idempotencyKey?: string;
  reason: string;
  sourceRefs: string[];
  targetScope: AgentRecommendationProposal['targetScope'];
}

export interface CognitiveOsBackendPersonalAgentDraftRequest {
  actorId: string;
  channelId: string;
  contextScope: PersonalAgentWorkflowDraft['contextScope'];
  idempotencyKey?: string;
  nodes: PersonalAgentWorkflowDraft['nodes'];
  requestedStatus?: PersonalAgentWorkflowDraft['status'];
  title: string;
  trigger: string;
}

export interface CognitiveOsBackendPersonalAgentDraftSubmissionRequest {
  actorId: string;
  externalRecordId?: string;
  idempotencyKey?: string;
  note?: string;
}

export interface CognitiveOsBackendContextSignalResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  idempotentReplay?: boolean;
  receipt: SignalHubLocalContractReceipt;
  record: ContextSignalProjection;
}

export interface CognitiveOsBackendContextSnapshotResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  idempotentReplay?: boolean;
  receipt: SignalHubLocalContractReceipt;
  record: ContextSnapshotProjection;
}

export interface CognitiveOsBackendAgentFeedbackResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  feedback: AgentFeedbackRecord;
  idempotentReplay?: boolean;
  receipt: SignalHubLocalContractReceipt;
}

export interface CognitiveOsBackendAgentRecommendationResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  idempotentReplay?: boolean;
  receipt: SignalHubLocalContractReceipt;
  recommendation: AgentRecommendationProposal;
}

export interface CognitiveOsBackendPersonalAgentDraftResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  draft: PersonalAgentWorkflowDraft;
  idempotentReplay?: boolean;
  receipt: SignalHubLocalContractReceipt;
  validationErrors: PersonalAgentWorkflowDraftValidationError[];
}

export interface CognitiveOsBackendPersonalAgentDraftSubmissionResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  idempotentReplay?: boolean;
  receipt: PersonalAgentWorkflowDraftSubmissionReceipt;
}

export interface CognitiveOsBackendChannelInvitationResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  member: ChannelMember;
  message: ChannelMessage;
  receipt?: BackendResourceMutationBatchReceipt;
}

export interface CognitiveOsBackendChannelMessageResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  message: ChannelMessage;
  receipt?: BackendResourceMutationBatchReceipt;
}

export interface CognitiveOsBackendChannelMessageDeletionResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  deletedMessageId: string;
  receipt?: BackendResourceMutationBatchReceipt;
}

export interface CognitiveOsBackendChannelWorkflowCommandRequest {
  actorId: string;
  commandId: ChannelWorkflowCommandId;
  ideaId?: string;
  idempotencyKey?: string;
  payload: string;
  replyToMessageId?: string;
  sharedPost?: ChannelMessage['sharedPost'];
}

export interface CognitiveOsBackendChannelWorkflowCommandResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvents: AuditEvent[];
  effects: WorkflowEffect[];
  idempotentReplay?: boolean;
  message: ChannelMessage;
  outboxItems: WorkflowOutboxItem[];
  receipts?: BackendResourceMutationBatchReceipt[];
}

export interface CognitiveOsBackendChannelThreadResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  idempotentReplay?: boolean;
  receipt?: BackendResourceMutationBatchReceipt;
  thread: ChannelThread;
}

export interface CognitiveOsBackendChannelNotificationPreferenceRequest {
  actorId: string;
  notificationKeywords?: string[];
  notificationLevel: ChannelNotificationLevel;
}

export interface CognitiveOsBackendChannelNotificationPreferenceResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  idempotentReplay?: boolean;
  preference: UserChannelPreference;
}

export interface CognitiveOsBackendChannelDiscussionResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  discussion: ChannelDiscussion;
  idempotentReplay?: boolean;
  receipt?: BackendResourceMutationBatchReceipt;
}

export interface CognitiveOsBackendChannelPinnedItemResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  idempotentReplay?: boolean;
  pinnedItem: ChannelPinnedItem;
  receipt?: BackendResourceMutationBatchReceipt;
}

export interface CognitiveOsBackendChannelHuddleNoteResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  note: ChannelHuddleNote;
  receipt?: BackendResourceMutationBatchReceipt;
}

export interface CognitiveOsBackendChannelWorkflowDraftResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  draft: ChannelWorkflowDraft;
}

export interface CognitiveOsBackendChannelWorkflowGenerationRequest {
  actorId: string;
  prompt: string;
  sourceRefs?: string[];
}

export interface CognitiveOsBackendChannelWorkflowGenerationResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  candidate: WorkflowGenerationCandidate & {
    riskSummary: WorkflowGenerationRiskSummary;
    validationIssues: WorkflowGenerationValidationIssue[];
  };
  idempotentReplay?: boolean;
}

export interface CognitiveOsBackendChannelWorkflowRunResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  createdMessages?: ChannelMessage[];
  externalReceipts?: WorkflowOutboxItem[];
  formResponse?: ChannelWorkflowFormResponse;
  run: ChannelWorkflowRun;
}

export interface CognitiveOsBackendChannelWorkflowAgentRunResponse {
  snapshot: CognitiveOsSnapshot;
  agentRun: AgentRuntimeRun;
  auditEvent: AuditEvent;
  createdMessages?: ChannelMessage[];
  receipt?: BackendResourceMutationBatchReceipt;
  workflowAuditEvent: AuditEvent;
  workflowRun: ChannelWorkflowRun;
}

export interface CognitiveOsBackendWorkflowExternalReceipt {
  agentRunId?: string;
  id: string;
  idempotencyKey: string;
  operation: string;
  payloadRef: string;
  routeId: string;
  sourceRefs: string[];
  status: 'queued';
  submittedAt: string;
  targetSystem: string;
  workflowRunId: string;
}

export interface CognitiveOsBackendChannelWorkflowCheckpointDecisionResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  createdCanvasBlocks?: ChannelCanvasBlock[];
  createdListItems?: ChannelListItem[];
  createdMessages?: ChannelMessage[];
  createdOpportunities?: Opportunity[];
  externalReceipts?: CognitiveOsBackendWorkflowExternalReceipt[];
  routeAuditEvents?: AuditEvent[];
  workflowRun: ChannelWorkflowRun;
}

export interface CognitiveOsBackendChannelWorkflowAgentEvaluationResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  externalReceipts?: WorkflowOutboxItem[];
  idempotentReplay?: boolean;
  workflowRun: ChannelWorkflowRun;
}

export interface CognitiveOsBackendChannelWorkflowAgentManagementReceiptResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  idempotentReplay?: boolean;
  outboxItem: WorkflowOutboxItem;
  workflowRun: ChannelWorkflowRun;
}

export interface CognitiveOsBackendChannelWorkflowExternalReceiptResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  idempotentReplay?: boolean;
  outboxItem: WorkflowOutboxItem;
  workflowRun: ChannelWorkflowRun;
}

export interface CognitiveOsBackendChannelHuddleListItemsResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent?: AuditEvent;
  idempotentReplay?: boolean;
  items: ChannelListItem[];
  note: ChannelHuddleNote;
  receipt?: BackendResourceMutationBatchReceipt;
}

export interface CognitiveOsBackendChannelHuddleOpportunityDraftsResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent?: AuditEvent;
  idempotentReplay?: boolean;
  note: ChannelHuddleNote;
  opportunities: Opportunity[];
  receipt?: BackendResourceMutationBatchReceipt;
}

export interface CognitiveOsBackendChannelListItemResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent?: AuditEvent;
  idempotentReplay?: boolean;
  item: ChannelListItem;
  receipt?: BackendResourceMutationBatchReceipt;
}

export interface CognitiveOsBackendChannelCanvasBlockResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent?: AuditEvent;
  block: ChannelCanvasBlock;
  idempotentReplay?: boolean;
  receipt?: BackendResourceMutationBatchReceipt;
}

export interface CognitiveOsBackendDailyCognitiveDiffResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  diff: CognitiveDiff;
  receipt?: BackendResourceMutationBatchReceipt;
}

export interface CognitiveOsBackendGovernanceApprovalDecisionResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvents: AuditEvent[];
  outboxItem: WorkflowOutboxItem;
  message?: ChannelMessage;
}

export interface CognitiveOsBackendAgentHubHumanInputResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvents?: AuditEvent[];
  receipt?: BackendResourceMutationBatchReceipt;
  run?: AgentRuntimeRun;
}

export interface CognitiveOsBackendAgentHubMessageShortcutResponse {
  snapshot: CognitiveOsSnapshot;
  agentHubTrigger?: {
    executionId?: string;
    idempotentReplay?: boolean;
    mode?: 'agenthub' | 'local';
    receipt?: BackendResourceMutationBatchReceipt;
    retryable?: boolean;
    workspaceId?: string;
  };
  message: ChannelMessage;
}

export interface PlaneConnectorValidationRequest {
  apiKey?: string;
  baseUrl?: string;
  workspaceSlug?: string;
}

export interface PlaneConnectorValidationResult {
  targetSystem: 'plane';
  status: 'ready' | 'not_configured' | 'failed';
  checkedAt: string;
  validationUrl?: string;
  missingFields: string[];
  errorCode?: string;
  errorMessage?: string;
}

export interface JiraConnectorValidationRequest {
  apiTokenRef?: string;
  authMode?: 'api_token' | 'oauth_app' | 'pat';
  baseUrlRef?: string;
  bearerTokenRef?: string;
  cloudIdRef?: string;
  deploymentKind?: 'cloud' | 'data_center';
  emailRef?: string;
  fieldMap?: {
    epicLink?: string;
    epicName?: string;
    labels?: string;
    sourceId?: string;
    traceability?: string;
  };
  issueTypeMap?: {
    epic?: string;
    subtask?: string;
    workItem?: string;
  };
  personalAccessTokenRef?: string;
  projectKeyRef?: string;
  webhookSecretRef?: string;
}

export interface JiraConnectorValidationResult {
  targetSystem: 'jira';
  deploymentKind: 'cloud' | 'data_center';
  status: 'ready' | 'not_configured' | 'failed';
  checkedAt: string;
  validationUrl?: string;
  missingFields: string[];
  errorCode?: string;
  errorMessage?: string;
  repairActions?: string[];
}

export interface CognitiveOsBackendHealth {
  ok: boolean;
  service?: string;
  [key: string]: unknown;
}

export interface CognitiveOsBackendReadinessCheck {
  name: string;
  status: 'ready' | 'configured' | 'not_configured';
  detail?: Record<string, unknown>;
}

export interface CognitiveOsBackendReadiness {
  ok: boolean;
  service: string;
  checks: CognitiveOsBackendReadinessCheck[];
}

export interface CognitiveOsApiContractEndpoint {
  method: string;
  path: string;
  summary: string;
}

export interface CognitiveOsApiContractGroup {
  group: string;
  endpoints: CognitiveOsApiContractEndpoint[];
}

export interface CognitiveOsApiContract {
  schemaVersion: string;
  generatedAt: string;
  capabilityContracts: unknown[];
  endpointGroups: CognitiveOsApiContractGroup[];
}

export interface CognitiveOsBackendPostLaunchReviewBundle {
  projectPackage: ProjectInitiationPackage;
  pipeline?: ProductionPipeline;
  handoff?: ProjectHandoffPayload;
  productionStatus?: ProductionSystemStatusRecord;
  analysis: PostLaunchAnalysisModel;
  reviewSession: PostLaunchReviewSession;
  knowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  learningEntries: WorkOrderLearningEntry[];
}

export type CognitiveOsKnowledgeIntegrationQueryMode = 'ask' | 'both' | 'search';

export interface CognitiveOsKnowledgeIntegrationQueryRequest {
  actorId?: string;
  channelId?: string;
  ideaId?: string;
  maxItems?: number;
  mode?: CognitiveOsKnowledgeIntegrationQueryMode;
  projectPackageId?: string;
  query: string;
}

export interface CognitiveOsKnowledgeIntegrationQueryResult {
  answer?: {
    citations?: string[];
    text?: string;
    [key: string]: unknown;
  };
  search?: {
    items?: Array<{
      id?: string;
      summary?: string;
      title?: string;
      [key: string]: unknown;
    }>;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface CognitiveOsBackendKnowledgeIntegrationQueryResponse {
  auditEvent: AuditEvent;
  interactionRecord: KnowledgeInteractionRecord;
  query: CognitiveOsKnowledgeIntegrationQueryRequest & {
    mode: CognitiveOsKnowledgeIntegrationQueryMode;
  };
  result: CognitiveOsKnowledgeIntegrationQueryResult;
}

/**
 * OntoCore 实体解析结果（前端契约，镜像 server/ontocoreClient.ts 的出站响应）。
 * 未接入 / 无权限时优雅降级：`configured=false` 表示 OntoCore 未部署，`notFound` 收集解析失败的 rid。
 */
export interface CognitiveOsOntoCoreResolvedEntity {
  rid: string;
  objectTypeRid: string;
  ontologyRid: string;
  primaryKey: string;
  displayName: string;
  summary: string;
  keyProps: Array<{ label: string; value: string }>;
  url: string;
  asOf: string;
  markings: string[];
}

export interface CognitiveOsOntoCoreResolveResult {
  items: CognitiveOsOntoCoreResolvedEntity[];
  notFound: string[];
  configured: boolean;
  error?: string;
}

export interface CognitiveOsOntoCoreResolveRequest {
  rids?: string[];
  sourceRefs?: string[];
}

export type CognitiveOsSignalHubSearchAnswerRequest = SignalHubSearchAnswerReadModelRequest;

export type CognitiveOsBackendSearchAnswerResponse = SignalHubSearchAnswerReadModelResponse;

export interface AdminApprovalTokenMintRequest {
  channelId: string;
  operation: string;
  ttlMinutes?: number;
  userId: string;
}

export interface CognitiveOsBackendCommandApi {
  runCommand: (command: CognitiveOsBackendWorkflowCommand) => Promise<CognitiveOsBackendWorkflowCommandResponse>;
  runBackendWorkerCycle: (options?: {
    triggeredBy?: string;
    workspaceIds?: string[];
  }) => Promise<BackendWorkerCycleRun>;
  runConnectorJob: (
    jobId: string,
    options?: { actor?: string },
  ) => Promise<CognitiveOsBackendConnectorJobRunResponse>;
  applyConnectorRemediation: (
    jobId: string,
    input: {
      actor?: string;
      mode: ConnectorRemediationActionOptions['mode'];
      reason?: string;
    },
  ) => Promise<CognitiveOsBackendConnectorRemediationResponse>;
  retryWorkflowOutboxItem: (
    itemId: string,
    input?: {
      reason?: string;
      triggeredBy?: string;
    },
  ) => Promise<CognitiveOsBackendWorkflowOutboxRetryResponse>;
  runAgentRuntimeTask: (task: {
    actor?: string;
    channelId?: string;
    ideaId?: string;
    kind: 'discussion_intervention' | 'daily_summary' | 'idea_research';
  }) => Promise<CognitiveOsBackendAgentRuntimeRunResponse>;
  generateDocumentAgentDraft: (
    request: CognitiveOsBackendDocumentAgentDraftRequest,
  ) => Promise<CognitiveOsBackendDocumentAgentDraftResponse>;
  generateScenarioAdvice: (
    request: CognitiveOsBackendScenarioAdviceRequest,
  ) => Promise<CognitiveOsBackendScenarioAdviceResponse>;
  submitContextSignal: (
    input: CognitiveOsBackendContextSignalRequest,
  ) => Promise<CognitiveOsBackendContextSignalResponse>;
  createContextSnapshot: (
    input: CognitiveOsBackendContextSnapshotRequest,
  ) => Promise<CognitiveOsBackendContextSnapshotResponse>;
  submitAgentFeedback: (
    agentId: string,
    input: CognitiveOsBackendAgentFeedbackRequest,
  ) => Promise<CognitiveOsBackendAgentFeedbackResponse>;
  submitAgentRecommendation: (
    agentId: string,
    input: CognitiveOsBackendAgentRecommendationRequest,
  ) => Promise<CognitiveOsBackendAgentRecommendationResponse>;
  savePersonalAgentDraft: (
    input: CognitiveOsBackendPersonalAgentDraftRequest,
  ) => Promise<CognitiveOsBackendPersonalAgentDraftResponse>;
  submitPersonalAgentDraft: (
    draftId: string,
    input: CognitiveOsBackendPersonalAgentDraftSubmissionRequest,
  ) => Promise<CognitiveOsBackendPersonalAgentDraftSubmissionResponse>;
  executeChannelWorkflowCommand: (
    channelId: string,
    input: CognitiveOsBackendChannelWorkflowCommandRequest,
  ) => Promise<CognitiveOsBackendChannelWorkflowCommandResponse>;
  createChannelThread: (
    channelId: string,
    input: {
      actorId: string;
      rootMessageId: string;
    },
  ) => Promise<CognitiveOsBackendChannelThreadResponse>;
  toggleChannelThreadFollow: (
    channelId: string,
    threadId: string,
    input: {
      actorId: string;
    },
  ) => Promise<CognitiveOsBackendChannelThreadResponse>;
  markChannelThreadRead: (
    channelId: string,
    threadId: string,
    input: {
      actorId: string;
    },
  ) => Promise<CognitiveOsBackendChannelThreadResponse>;
  updateChannelNotificationPreference: (
    channelId: string,
    input: CognitiveOsBackendChannelNotificationPreferenceRequest,
  ) => Promise<CognitiveOsBackendChannelNotificationPreferenceResponse>;
  createChannelDiscussion: (
    channelId: string,
    input: {
      actorId: string;
      participantIds?: string[];
      sensitivity?: ChannelDiscussion['sensitivity'];
      sourceRefs: string[];
      title: string;
      topic: string;
    },
  ) => Promise<CognitiveOsBackendChannelDiscussionResponse>;
  pinChannelItem: (
    channelId: string,
    input: {
      actorId: string;
      kind: ChannelPinnedItem['kind'];
      label: string;
      sourceRef: string;
    },
  ) => Promise<CognitiveOsBackendChannelPinnedItemResponse>;
  createChannelHuddleNote: (
    channelId: string,
    input: {
      actorId: string;
    },
  ) => Promise<CognitiveOsBackendChannelHuddleNoteResponse>;
  saveChannelWorkflowDraft: (
    channelId: string,
    input: {
      actorId: string;
      executionPermissions?: ChannelWorkflowDraft['executionPermissions'];
      schedule?: ChannelWorkflowScheduleConfig;
      scope?: ChannelWorkflowDraft['scope'];
      sourceRefs?: string[];
      status?: ChannelWorkflowDraft['status'];
      stepDetails?: ChannelWorkflowStepDetail[];
      steps: string[];
      title?: string;
      trigger: string;
    },
  ) => Promise<CognitiveOsBackendChannelWorkflowDraftResponse>;
  generateChannelWorkflowDraftCandidate: (
    channelId: string,
    input: CognitiveOsBackendChannelWorkflowGenerationRequest,
  ) => Promise<CognitiveOsBackendChannelWorkflowGenerationResponse>;
  recordChannelWorkflowRun: (
    channelId: string,
    draftId: string,
    input: {
      actorId: string;
      failureReason?: string;
      inputVariables?: Record<string, unknown>;
      status?: ChannelWorkflowRunStatus;
    },
  ) => Promise<CognitiveOsBackendChannelWorkflowRunResponse>;
  runChannelWorkflowLink: (
    channelId: string,
    workflowLinkId: string,
    input: {
      actorId: string;
      clickId?: string;
      inputVariables?: Record<string, unknown>;
      sourceRefs?: string[];
    },
  ) => Promise<CognitiveOsBackendChannelWorkflowRunResponse>;
  retryChannelWorkflowRun: (
    channelId: string,
    runId: string,
    input: {
      actorId: string;
    },
  ) => Promise<CognitiveOsBackendChannelWorkflowRunResponse>;
  runChannelWorkflowAgentStep: (
    channelId: string,
    runId: string,
    input: {
      actorId: string;
      kind?: AgentRuntimeRun['taskKind'];
      stepId: string;
    },
  ) => Promise<CognitiveOsBackendChannelWorkflowAgentRunResponse>;
  decideChannelWorkflowCheckpoint: (
    channelId: string,
    runId: string,
    checkpointId: string,
    input: {
      actorId: string;
      comment?: string;
      decision: 'approved' | 'needs_changes' | 'rejected';
      editedPayloadRefs?: string[];
      selectedActionSuggestionIds?: string[];
    },
  ) => Promise<CognitiveOsBackendChannelWorkflowCheckpointDecisionResponse>;
  collectChannelWorkflowAgentEvaluation: (
    channelId: string,
    runId: string,
    input: {
      actorId: string;
      agentRunId: string;
      critique?: string;
      improvementSuggestion?: string;
      rating?: string;
      recommendation?: string;
    },
  ) => Promise<CognitiveOsBackendChannelWorkflowAgentEvaluationResponse>;
  recordChannelWorkflowAgentManagementReceipt: (
    channelId: string,
    runId: string,
    outboxItemId: string,
    input: {
      actorId: string;
      errorMessage?: string;
      externalProposalId?: string;
      externalUrl?: string;
      metadata?: Record<string, unknown>;
      resultSummary?: string;
      status: 'accepted' | 'needs_changes' | 'rejected';
    },
  ) => Promise<CognitiveOsBackendChannelWorkflowAgentManagementReceiptResponse>;
  recordChannelWorkflowExternalReceipt: (
    channelId: string,
    runId: string,
    outboxItemId: string,
    input: {
      actorId: string;
      errorMessage?: string;
      externalRecordId?: string;
      externalUrl?: string;
      metadata?: Record<string, unknown>;
      resultSummary?: string;
      status: 'accepted' | 'needs_changes' | 'rejected';
    },
  ) => Promise<CognitiveOsBackendChannelWorkflowExternalReceiptResponse>;
  submitChannelWorkflowFormResponse: (
    channelId: string,
    runId: string,
    input: {
      actorId: string;
      answers: Array<{
        questionId: string;
        value: string;
      }>;
      stepId?: string;
    },
  ) => Promise<CognitiveOsBackendChannelWorkflowRunResponse>;
  createChannelListItemsFromHuddleNote: (
    channelId: string,
    noteId: string,
    input: {
      actorId: string;
    },
  ) => Promise<CognitiveOsBackendChannelHuddleListItemsResponse>;
  createChannelOpportunityDraftsFromHuddleNote: (
    channelId: string,
    noteId: string,
    input: {
      actorId: string;
    },
  ) => Promise<CognitiveOsBackendChannelHuddleOpportunityDraftsResponse>;
  toggleChannelMessageReaction: (
    channelId: string,
    messageId: string,
    input: {
      actorId: string;
      label?: string;
      reactionKey: string;
    },
  ) => Promise<CognitiveOsBackendChannelMessageResponse>;
  toggleChannelMessageUserFlag: (
    channelId: string,
    messageId: string,
    input: {
      actorId: string;
      flag: 'later' | 'saved';
    },
  ) => Promise<CognitiveOsBackendChannelMessageResponse>;
  editChannelMessage: (
    channelId: string,
    messageId: string,
    input: {
      actorId: string;
      content: string;
    },
  ) => Promise<CognitiveOsBackendChannelMessageResponse>;
  deleteChannelMessage: (
    channelId: string,
    messageId: string,
    input: {
      actorId: string;
    },
  ) => Promise<CognitiveOsBackendChannelMessageDeletionResponse>;
  createChannelListItemFromMessage: (
    channelId: string,
    listId: string,
    input: {
      actorId: string;
      messageId: string;
    },
  ) => Promise<CognitiveOsBackendChannelListItemResponse>;
  createChannelCanvasBlockFromDiscussion: (
    channelId: string,
    canvasId: string,
    input: {
      actorId: string;
      discussionId: string;
    },
  ) => Promise<CognitiveOsBackendChannelCanvasBlockResponse>;
  inviteChannelMember: (
    channelId: string,
    input: {
      actorId: string;
      memberName: string;
      role?: string;
    },
  ) => Promise<CognitiveOsBackendChannelInvitationResponse>;
  addChannelAiRole: (
    channelId: string,
    input: {
      actorId: string;
      aiMode?: Channel['aiMode'];
      aiName?: string;
      role?: string;
    },
  ) => Promise<CognitiveOsBackendChannelInvitationResponse>;
  decideChannelInvitation: (
    channelId: string,
    memberId: string,
    input: {
      actorId: string;
      decision: 'accept' | 'reject' | 'revoke';
    },
  ) => Promise<CognitiveOsBackendChannelInvitationResponse>;
  updateChannelMemberRole: (
    channelId: string,
    memberId: string,
    input: {
      actorId: string;
      aiMode?: Channel['aiMode'];
      role: string;
    },
  ) => Promise<CognitiveOsBackendChannelInvitationResponse>;
  removeChannelMember: (
    channelId: string,
    memberId: string,
    input: {
      actorId: string;
    },
  ) => Promise<CognitiveOsBackendChannelInvitationResponse>;
  decideGovernanceApproval: (
    outboxItemId: string,
    input: {
      actorId: string;
      decision: 'approve' | 'reject';
      rejectionReason?: string;
    },
  ) => Promise<CognitiveOsBackendGovernanceApprovalDecisionResponse>;
  submitAgentHubHumanInput: (
    executionId: string,
    input: {
      actorId: string;
      comment?: string;
      decision: 'approve' | 'reject';
      input?: Record<string, unknown>;
    },
  ) => Promise<CognitiveOsBackendAgentHubHumanInputResponse>;
  triggerAgentHubMessageShortcut: (
    channelId: string,
    messageId: string,
    input: {
      actorId: string;
      prompt?: string;
    },
  ) => Promise<CognitiveOsBackendAgentHubMessageShortcutResponse>;
}

export interface CognitiveOsBackendWorkerOperations {
  auditEvents: AuditEvent[];
  backendWorkerCycles: BackendWorkerCycleRun[];
  channelWorkflowRuns?: ChannelWorkflowRun[];
  connectorJobs: ProjectManagementConnectorJob[];
  connectorRemediationRecords?: ConnectorRemediationRecord[];
  connectorWorkerRuns?: ConnectorWorkerRun[];
  overview?: WorkerOperationsOverview;
  productionWorkOrders: ProductionWorkOrder[];
  workflowOutboxItems: WorkflowOutboxItem[];
  workflowOutboxWorkerRuns: WorkflowOutboxWorkerRun[];
  agentRuntimeRuns: AgentRuntimeRun[];
  backendResourceMutationReceipts: BackendResourceMutationBatchReceipt[];
}

export type CognitiveOsBackendInnovationOperations = InnovationOperationsReadModel;

export type CognitiveOsBackendResourceMutationBatchResult = BackendResourceMutationBatchReceipt & {
  idempotentReplay?: boolean;
};

export type CognitiveOsBackendResourceTableName =
  | 'channels'
  | 'channel_sections'
  | 'channel_threads'
  | 'channel_discussions'
  | 'channel_pinned_items'
  | 'channel_canvases'
  | 'channel_canvas_blocks'
  | 'channel_lists'
  | 'channel_list_items'
  | 'channel_huddle_notes'
  | 'channel_members'
  | 'channel_messages'
  | 'cognitive_diffs'
  | 'signals'
  | 'opportunities'
  | 'ideas'
  | 'idea_research_dossiers'
  | 'project_initiation_packages'
  | 'project_handoff_payloads'
  | 'post_launch_review_sessions'
  | 'actions'
  | 'knowledge_interaction_records'
  | 'knowledge_candidates'
  | 'channel_knowledge_packets'
  | 'external_information_sources'
  | 'external_scanner_jobs'
  | 'external_information_scan_runs'
  | 'production_work_orders'
  | 'work_order_learning_entries'
  | 'workflow_outbox_items'
  | 'workflow_outbox_worker_runs'
  | 'connector_worker_runs'
  | 'backend_worker_cycles'
  | 'backend_resource_mutation_receipts'
  | 'notification_delivery_intents'
  | 'notification_delivery_receipts'
  | 'agent_runtime_runs'
  | 'agent_traces'
  | 'agent_skills'
  | 'agent_memories'
  | 'agent_model_providers'
  | 'agent_model_routes'
  | 'managed_agents'
  | 'service_credentials'
  | 'role_bindings'
  | 'connector_configs'
  | 'connector_requests'
  | 'connector_jobs'
  | 'connector_remediation_records'
  | 'audit_events';

export type CognitiveOsBackendResourceRow<TableName extends CognitiveOsBackendResourceTableName> =
  TableName extends 'channels'
    ? Channel
    : TableName extends 'channel_sections'
      ? ChannelSection
      : TableName extends 'channel_threads'
        ? ChannelThread
        : TableName extends 'channel_discussions'
          ? ChannelDiscussion
          : TableName extends 'channel_pinned_items'
            ? ChannelPinnedItem
            : TableName extends 'channel_canvases'
              ? ChannelCanvas
              : TableName extends 'channel_canvas_blocks'
                ? ChannelCanvasBlock
                : TableName extends 'channel_lists'
                  ? ChannelList
                  : TableName extends 'channel_list_items'
                    ? ChannelListItem
                    : TableName extends 'channel_huddle_notes'
                      ? ChannelHuddleNote
                      : TableName extends 'channel_members'
                        ? ChannelMember
                        : TableName extends 'channel_messages'
                          ? ChannelMessage
                          : TableName extends 'cognitive_diffs'
                            ? CognitiveDiff
                            : TableName extends 'signals'
                              ? Signal
                              : TableName extends 'opportunities'
                                ? Opportunity
                                : TableName extends 'ideas'
                                  ? IdeaRecord
                                  : TableName extends 'idea_research_dossiers'
                                    ? IdeaResearchDossier
                                    : TableName extends 'project_initiation_packages'
                                      ? ProjectInitiationPackage
                                      : TableName extends 'project_handoff_payloads'
                                        ? ProjectHandoffPayload
                                        : TableName extends 'post_launch_review_sessions'
                                          ? PostLaunchReviewSession
                                          : TableName extends 'actions'
                                            ? ActionItem
                          : TableName extends 'knowledge_interaction_records'
                            ? KnowledgeInteractionRecord
                            : TableName extends 'knowledge_candidates'
                              ? KnowledgeCandidate
                              : TableName extends 'channel_knowledge_packets'
                                ? ChannelKnowledgePacket
                                : TableName extends 'external_information_sources'
                                  ? ExternalInformationSource
                                  : TableName extends 'external_scanner_jobs'
                                    ? ExternalScannerJob
                                    : TableName extends 'external_information_scan_runs'
                                      ? ExternalInformationScanRun
                                      : TableName extends 'production_work_orders'
                                        ? ProductionWorkOrder
                                      : TableName extends 'work_order_learning_entries'
                                        ? WorkOrderLearningEntry
                                        : TableName extends 'workflow_outbox_items'
                                          ? WorkflowOutboxItem
                                          : TableName extends 'workflow_outbox_worker_runs'
                                            ? WorkflowOutboxWorkerRun
                                            : TableName extends 'connector_worker_runs'
                                              ? ConnectorWorkerRun
                                              : TableName extends 'backend_worker_cycles'
                                                ? BackendWorkerCycleRun
                                                : TableName extends 'backend_resource_mutation_receipts'
                                                  ? BackendResourceMutationBatchReceipt
                                                  : TableName extends 'notification_delivery_intents'
                                                    ? SignalHubNotificationDeliveryIntent
                                                    : TableName extends 'notification_delivery_receipts'
                                                      ? SignalHubNotificationDeliveryReceipt
                                                      : TableName extends 'agent_runtime_runs'
                                                        ? AgentRuntimeRun
                                                        : TableName extends 'agent_traces'
                                                          ? AgentTrace
                                                          : TableName extends 'agent_skills'
                                                            ? AgentSkillDefinition
                                                            : TableName extends 'agent_memories'
                                                              ? AgentMemoryRecord
                                                              : TableName extends 'agent_model_providers'
                                                                ? AgentModelProviderCatalogItem
                                                                : TableName extends 'agent_model_routes'
                                                                  ? AgentModelRoute
                                                                  : TableName extends 'managed_agents'
                                                                    ? ManagedAgentDefinition
                                                                    : TableName extends 'service_credentials'
                                                                      ? AgentModelServiceCredential
                                                                      : TableName extends 'role_bindings'
                                                                        ? EnterpriseRoleBinding
                                                                        : TableName extends 'connector_configs'
                                                                          ? ProjectManagementConnectorConfig
                                                                          : TableName extends 'connector_requests'
                                                                            ? ProjectManagementConnectorRequest
                                                                            : TableName extends 'connector_jobs'
                                                                              ? ProjectManagementConnectorJob
                                                                              : TableName extends 'connector_remediation_records'
                                                                                ? ConnectorRemediationRecord
                                                                                : TableName extends 'audit_events'
                                                                                  ? AuditEvent
                                                                                  : unknown;

export type CognitiveOsBackendResourceMutationBatchStep =
  | {
      id: string;
      operation: 'delete';
      resourceId: string;
      tableName: CognitiveOsBackendResourceTableName;
    }
  | {
      id: string;
      operation: 'patch';
      patch: Record<string, unknown>;
      resourceId: string;
      tableName: CognitiveOsBackendResourceTableName;
    }
  | {
      id: string;
      operation: 'upsert';
      resourceId?: string;
      row: Record<string, unknown>;
      tableName: CognitiveOsBackendResourceTableName;
    };

export interface CognitiveOsBackendResourceMutationBatchRequest {
  id: string;
  idempotencyKey: string;
  operation: string;
  startedAt?: string;
  steps: CognitiveOsBackendResourceMutationBatchStep[];
}

export interface CognitiveOsBackendResourceApi {
  getHealth: () => Promise<CognitiveOsBackendHealth>;
  getReadiness: () => Promise<CognitiveOsBackendReadiness>;
  getApiContract: () => Promise<CognitiveOsApiContract>;
  getChannel: (channelId: string) => Promise<Channel>;
  listChannels: () => Promise<Channel[]>;
  listChannelMembers: (channelId: string) => Promise<ChannelMember[]>;
  listAllChannelMessages: () => Promise<ChannelMessage[]>;
  listChannelMessages: (channelId: string) => Promise<ChannelMessage[]>;
  listChannelThreadReadReceiptEvents: (
    channelId: string,
    query?: {
      limit?: number;
      since?: string;
    },
  ) => Promise<ChannelThreadReadReceiptEvent[]>;
  createChannelMessage: (
    channelId: string,
    input: {
      actorId: string;
      content: string;
      attachments?: ChannelMessageAttachmentInput[];
      kind?: ChannelMessage['kind'];
      replyToMessageId?: string;
      sharedPost?: ChannelMessage['sharedPost'];
      sourceRefs?: string[];
    },
  ) => Promise<CognitiveOsBackendChannelMessageResponse>;
  listAllCognitiveDiffs: () => Promise<CognitiveDiff[]>;
  listCognitiveDiffs: (channelId: string) => Promise<CognitiveDiff[]>;
  createDailyCognitiveDiff: (
    channelId: string,
    input: {
      actorId: string;
    },
  ) => Promise<CognitiveOsBackendDailyCognitiveDiffResponse>;
  listAllIdeas: () => Promise<IdeaRecord[]>;
  listIdeas: (channelId: string) => Promise<IdeaRecord[]>;
  listProjectPackages: (channelId: string) => Promise<ProjectInitiationPackage[]>;
  listProjectHandoffs: () => Promise<ProjectHandoffPayload[]>;
  listExternalInformationSources: () => Promise<ExternalInformationSource[]>;
  listExternalScannerJobs: () => Promise<ExternalScannerJob[]>;
  listExternalInformationScanRuns: () => Promise<ExternalInformationScanRun[]>;
  listAgentRuntimeRuns: () => Promise<AgentRuntimeRun[]>;
  listAgentTraces: () => Promise<AgentTrace[]>;
  listInnovationOperations: () => Promise<CognitiveOsBackendInnovationOperations>;
  listWorkerOperations: () => Promise<CognitiveOsBackendWorkerOperations>;
  listResources: <TableName extends CognitiveOsBackendResourceTableName>(
    tableName: TableName,
  ) => Promise<Array<CognitiveOsBackendResourceRow<TableName>>>;
  getResource: <TableName extends CognitiveOsBackendResourceTableName>(
    tableName: TableName,
    resourceId: string,
  ) => Promise<CognitiveOsBackendResourceRow<TableName>>;
  upsertResource: <Row = unknown>(
    tableName: CognitiveOsBackendResourceTableName,
    row: Row,
    resourceId?: string,
  ) => Promise<Row>;
  patchResource: <Row = unknown>(
    tableName: CognitiveOsBackendResourceTableName,
    resourceId: string,
    patch: Partial<Row>,
  ) => Promise<Row>;
  deleteResource: <Row = unknown>(
    tableName: CognitiveOsBackendResourceTableName,
    resourceId: string,
  ) => Promise<Row | undefined>;
  runResourceMutationBatch: (
    request: CognitiveOsBackendResourceMutationBatchRequest,
  ) => Promise<CognitiveOsBackendResourceMutationBatchResult>;
  mintAdminApprovalToken: (request: AdminApprovalTokenMintRequest) => Promise<AdminApprovalToken>;
  loadPostLaunchReview: (
    ideaId: string,
    targetSystem: ProjectManagementTargetSystem,
  ) => Promise<CognitiveOsBackendPostLaunchReviewBundle>;
  queryKnowledgeIntegration: (
    request: CognitiveOsKnowledgeIntegrationQueryRequest,
  ) => Promise<CognitiveOsBackendKnowledgeIntegrationQueryResponse>;
  /**
   * 解析 `ontocore:`/`ontology:` 文档引用为实体（直连 OntoCore 数据面，转发用户身份做 CBAC）。
   * 仅 backend 模式可用；未接入时后端返回 `configured=false` 降级结果。
   */
  resolveOntoCoreRefs: (rids: string[]) => Promise<CognitiveOsOntoCoreResolveResult>;
  querySignalHubSearchAnswer: (
    request: CognitiveOsSignalHubSearchAnswerRequest,
  ) => Promise<CognitiveOsBackendSearchAnswerResponse>;
  validatePlaneConnector: (config: PlaneConnectorValidationRequest) => Promise<PlaneConnectorValidationResult>;
  validateJiraConnector: (config: JiraConnectorValidationRequest) => Promise<JiraConnectorValidationResult>;
  dryRunAgentModelRoute: (request: AgentModelDryRunRequest) => Promise<AgentModelDryRunResult>;
}

export type CognitiveOsApiMode =
  | {
      mode: 'backend';
      backendBaseUrl: string;
      workspaceId: string;
    }
  | {
      mode: 'local';
      workspaceId: string;
    };

export function resolveCognitiveOsApiMode(options: {
  backendBaseUrl?: string;
  workspaceId?: string;
  /**
   * Phase 6「强制后端」开关：为 true 且未提供 backendBaseUrl 时，**快速失败**（抛错）
   * 而非静默回落 local demo。默认 false —— 保持「有后端地址即走后端、否则回落 local」，
   * 不打断无后端演示。部署方在生产环境把它置 true（配合真实后端地址）即杜绝单机降级。
   */
  requireBackend?: boolean;
}): CognitiveOsApiMode {
  const workspaceId = options.workspaceId || defaultWorkspaceId;
  const backendBaseUrl = options.backendBaseUrl?.trim();

  if (backendBaseUrl) {
    return {
      mode: 'backend',
      backendBaseUrl: trimTrailingSlash(backendBaseUrl),
      workspaceId,
    };
  }

  if (options.requireBackend) {
    throw new Error(
      'Cognitive OS 已配置为强制后端模式（requireBackend=true），但未提供 backendBaseUrl。' +
        '请设置 VITE_COGNITIVE_OS_API_BASE_URL 指向真实后端，或关闭强制后端（不设 VITE_COGNITIVE_OS_REQUIRE_BACKEND）。',
    );
  }

  return {
    mode: 'local',
    workspaceId,
  };
}

export function createCognitiveOsBackendApi(options: CognitiveOsBackendApiOptions): CognitiveOsMockApi {
  const fetchFn = options.fetchFn ?? fetch;
  const workspaceId = options.workspaceId ?? defaultWorkspaceId;
  const url = snapshotPath(options.baseUrl, workspaceId);

  const loadSnapshot = async () => normalizeCognitiveOsSnapshot(await readJson<unknown>(await fetchFn(url)));
  const saveSnapshot = async (snapshot: CognitiveOsSnapshot) =>
    normalizeCognitiveOsSnapshot(
      await readJson<unknown>(
        await fetchFn(url, {
          method: 'PUT',
          ...writeJson(snapshot),
        }),
      ),
    );

  return {
    loadSnapshot,
    saveSnapshot,
    patchSnapshot: async (patch) =>
      normalizeCognitiveOsSnapshot(
        await readJson<unknown>(
          await fetchFn(url, {
            method: 'PATCH',
            ...writeJson(patch),
          }),
        ),
      ),
    appendAuditEvent: async (event: AuditEvent, limit = 20) => {
      const current = await loadSnapshot();
      return saveSnapshot({
        ...current,
        auditEvents: [event, ...current.auditEvents.filter((item) => item.id !== event.id)].slice(0, limit),
      });
    },
    clearSnapshot: async () => saveSnapshot(createInitialCognitiveOsSnapshot()),
  };
}

export function createCognitiveOsClientApi(options: CognitiveOsClientApiOptions = {}): CognitiveOsMockApi {
  const mode = resolveCognitiveOsApiMode({
    backendBaseUrl: options.backendBaseUrl,
    workspaceId: options.workspaceId,
  });

  if (mode.mode === 'backend') {
    return createCognitiveOsBackendApi({
      baseUrl: mode.backendBaseUrl,
      workspaceId: mode.workspaceId,
      fetchFn: options.fetchFn,
    });
  }

  return createCognitiveOsMockApi(options.storage, {
    now: options.now,
  });
}
