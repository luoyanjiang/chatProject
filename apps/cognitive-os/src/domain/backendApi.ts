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
import type { ConnectorRemediationActionOptions } from './connectorRemediation';
import type {
  AgentModelDryRunRequest,
  AgentModelDryRunResult,
  AgentModelProviderCatalogItem,
  AgentModelRoute,
  AgentModelServiceCredential,
} from './agentModelSettings';
import type {
  AuditEvent,
  AgentRuntimeResearchArtifact,
  AgentRuntimeRun,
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
  ChannelMember,
  ChannelMessage,
  ChannelPinnedItem,
  ChannelSection,
  ChannelThread,
  ConnectorWorkerRun,
  ConnectorRemediationRecord,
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
  WorkOrderLearningEntry,
  ProductionWorkOrderTransition,
} from './types';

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

export interface CognitiveOsBackendAgentRuntimeRunResponse {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  agentRun: AgentRuntimeRun;
  createdMessages: ChannelMessage[];
}

export interface CognitiveOsBackendDocumentAgentDraftRequest {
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
  runAgentRuntimeTask: (task: {
    actor?: string;
    channelId?: string;
    ideaId?: string;
    kind: 'discussion_intervention' | 'daily_summary' | 'idea_research';
  }) => Promise<CognitiveOsBackendAgentRuntimeRunResponse>;
  generateDocumentAgentDraft: (
    request: CognitiveOsBackendDocumentAgentDraftRequest,
  ) => Promise<CognitiveOsBackendDocumentAgentDraftResponse>;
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
}

export interface CognitiveOsBackendWorkerOperations {
  auditEvents: AuditEvent[];
  backendWorkerCycles: BackendWorkerCycleRun[];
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
  | 'agent_runtime_runs'
  | 'agent_traces'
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
                                                  : TableName extends 'agent_runtime_runs'
                                                    ? AgentRuntimeRun
                                                    : TableName extends 'agent_traces'
                                                      ? AgentTrace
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
  createChannelMessage: (
    channelId: string,
    input: {
      actorId: string;
      content: string;
      kind?: ChannelMessage['kind'];
      replyToMessageId?: string;
      sharedPost?: ChannelMessage['sharedPost'];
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

const defaultWorkspaceId = 'default';

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

const snapshotPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/snapshot`;

const commandPath = (baseUrl: string, workspaceId: string, command: CognitiveOsBackendWorkflowCommand) => {
  const endpointByType: Record<CognitiveOsBackendWorkflowCommand['type'], string> = {
    approved_action_idea_promotion: 'approved-action-idea-promotion',
    idea_owner_assignment: 'idea-owner-assignment',
    action_decision: 'action-decision',
    channel_knowledge_packet_review: 'channel-knowledge-packet-review',
    channel_idea_candidate_review: 'channel-idea-candidate-review',
    validation_experiment_action_queue: 'validation-experiment-action-queue',
    research_playbook_task_action_queue: 'research-playbook-task-action-queue',
    agent_research_artifact_acceptance: 'agent-research-artifact-acceptance',
    idea_research_complete: 'idea-research-complete',
    project_submit: 'project-submit',
    project_approve: 'project-approve',
    work_order_transition: 'work-order-transition',
    learning_sync: 'learning-sync',
    learning_impact: 'learning-impact',
    review_knowledge_intake_sync: 'review-knowledge-intake-sync',
    knowledge_platform_callback: 'knowledge-platform-callback',
    project_management_status_callback: 'project-management-status-callback',
  };

  return `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/commands/${
    endpointByType[command.type]
  }`;
};

const connectorJobRunPath = (baseUrl: string, jobId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/connector-jobs/${encodeURIComponent(jobId)}/run`;

const connectorRemediationPath = (baseUrl: string, workspaceId: string, jobId: string) =>
  workspaceResourcePath(baseUrl, workspaceId, `/connector-jobs/${encodeURIComponent(jobId)}/remediation`);

const backendWorkerRunCyclePath = (baseUrl: string) => `${trimTrailingSlash(baseUrl)}/api/backend-worker/run-cycle`;

const workspaceResourcePath = (baseUrl: string, workspaceId: string, resourcePath: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}${resourcePath}`;

const genericResourcePath = (
  baseUrl: string,
  workspaceId: string,
  tableName: CognitiveOsBackendResourceTableName,
  resourceId?: string,
) =>
  workspaceResourcePath(
    baseUrl,
    workspaceId,
    `/resources/${encodeURIComponent(tableName)}${resourceId ? `/${encodeURIComponent(resourceId)}` : ''}`,
  );

const resourceMutationBatchPath = (baseUrl: string, workspaceId: string) =>
  workspaceResourcePath(baseUrl, workspaceId, '/resource-mutations/run-batch');

const adminApprovalTokenPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/approvals/admin-token`;

const backendHealthPath = (baseUrl: string) => `${trimTrailingSlash(baseUrl)}/api/health`;

const backendReadinessPath = (baseUrl: string) => `${trimTrailingSlash(baseUrl)}/api/readiness`;

const apiContractPath = (baseUrl: string) => `${trimTrailingSlash(baseUrl)}/api/contracts/cognitive-os`;

const knowledgeIntegrationQueryPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/knowledge-integration/query`;

const planeConnectorValidatePath = (baseUrl: string) => `${trimTrailingSlash(baseUrl)}/api/connectors/plane/validate`;

const jiraConnectorValidatePath = (baseUrl: string) => `${trimTrailingSlash(baseUrl)}/api/connectors/jira/validate`;

const agentRuntimeRunPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/agent-runtime/run`;

const documentAgentDraftPath = (baseUrl: string, workspaceId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(
    workspaceId,
  )}/agent-chatgpt/document-draft`;

const agentModelRouteDryRunPath = (baseUrl: string, workspaceId: string, routeId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(
    workspaceId,
  )}/agent-model-routes/${encodeURIComponent(routeId)}/dry-run`;

const channelInvitationPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/invitations`;

const channelMessagePath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/messages`;

const channelWorkflowCommandPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/commands`;

const channelThreadPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/threads`;

const channelDiscussionPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/discussions`;

const channelPinPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/pins`;

const channelListItemFromMessagePath = (baseUrl: string, workspaceId: string, channelId: string, listId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/lists/${encodeURIComponent(listId)}/items/from-message`;

const channelCanvasBlockFromDiscussionPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  canvasId: string,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/canvases/${encodeURIComponent(canvasId)}/blocks/from-discussion`;

const dailyCognitiveDiffPath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/daily-diffs`;

const channelAiRolePath = (baseUrl: string, workspaceId: string, channelId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/ai-roles`;

const channelInvitationDecisionPath = (
  baseUrl: string,
  workspaceId: string,
  channelId: string,
  memberId: string,
) =>
  `${channelInvitationPath(baseUrl, workspaceId, channelId)}/${encodeURIComponent(memberId)}/decision`;

const channelMemberPath = (baseUrl: string, workspaceId: string, channelId: string, memberId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(
    channelId,
  )}/members/${encodeURIComponent(memberId)}`;

const governanceApprovalDecisionPath = (baseUrl: string, workspaceId: string, outboxItemId: string) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(
    workspaceId,
  )}/governance-approvals/${encodeURIComponent(outboxItemId)}/decision`;

const postLaunchReviewPath = (
  baseUrl: string,
  workspaceId: string,
  ideaId: string,
  targetSystem: ProjectManagementTargetSystem,
) =>
  `${trimTrailingSlash(baseUrl)}/api/workspaces/${encodeURIComponent(workspaceId)}/post-launch-reviews/${encodeURIComponent(
    ideaId,
  )}?targetSystem=${encodeURIComponent(targetSystem)}`;

const commandBody = (command: CognitiveOsBackendWorkflowCommand) => {
  if (command.type === 'approved_action_idea_promotion') {
    return {
      actionId: command.actionId,
      actor: command.actor,
    };
  }

  if (command.type === 'idea_owner_assignment') {
    return {
      ideaId: command.ideaId,
      ownerMemberId: command.ownerMemberId,
      actor: command.actor,
    };
  }

  if (command.type === 'action_decision') {
    return {
      actionId: command.actionId,
      channelId: command.channelId,
      decision: command.decision,
      actor: command.actor,
    };
  }

  if (command.type === 'channel_knowledge_packet_review') {
    return {
      channelId: command.channelId,
      decision: command.decision,
      actor: command.actor,
    };
  }

  if (command.type === 'channel_idea_candidate_review') {
    return {
      channelId: command.channelId,
      decision: command.decision,
      actor: command.actor,
    };
  }

  if (command.type === 'validation_experiment_action_queue') {
    return {
      ideaId: command.ideaId,
      card: command.card,
      actor: command.actor,
    };
  }

  if (command.type === 'research_playbook_task_action_queue') {
    return {
      ideaId: command.ideaId,
      task: command.task,
      actor: command.actor,
    };
  }

  if (command.type === 'agent_research_artifact_acceptance') {
    return {
      ideaId: command.ideaId,
      runId: command.runId,
      artifact: command.artifact,
      actor: command.actor,
    };
  }

  if (command.type === 'idea_research_complete') {
    return {
      ideaId: command.ideaId,
      actor: command.actor,
    };
  }

  if (command.type === 'project_submit') {
    return {
      ideaId: command.ideaId,
      actor: command.actor,
    };
  }

  if (command.type === 'project_approve') {
    return {
      ideaId: command.ideaId,
      actor: command.actor,
      approvalToken: command.approvalToken,
      targetSystem: command.targetSystem,
    };
  }

  if (command.type === 'work_order_transition') {
    return {
      ideaId: command.ideaId,
      workOrderId: command.workOrderId,
      transition: command.transition,
      actor: command.actor,
    };
  }

  if (command.type === 'learning_sync') {
    return {
      ideaId: command.ideaId,
      learningEntryId: command.learningEntryId,
      actor: command.actor,
    };
  }

  if (command.type === 'knowledge_platform_callback') {
    return {
      actor: command.actor,
      callback: command.callback,
    };
  }

  if (command.type === 'review_knowledge_intake_sync') {
    return {
      ideaId: command.ideaId,
      actor: command.actor,
      targetSystem: command.targetSystem,
    };
  }

  if (command.type === 'project_management_status_callback') {
    return {
      actor: command.actor,
      callback: command.callback,
    };
  }

  return {
    ideaId: command.ideaId,
    actor: command.actor,
    targetSystem: command.targetSystem,
  };
};

const readJson = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    let errorMessage: string | undefined;

    try {
      const payload = (await response.clone().json()) as { error?: unknown };
      errorMessage = typeof payload.error === 'string' ? payload.error : undefined;
    } catch {
      errorMessage = undefined;
    }

    throw new Error(errorMessage ?? `Cognitive OS backend request failed with HTTP ${response.status}`);
  }

  return response.json() as Promise<T>;
};

const writeJson = (body: unknown): RequestInit => ({
  headers: {
    'content-type': 'application/json',
  },
  body: JSON.stringify(body),
});

export function resolveCognitiveOsApiMode(options: {
  backendBaseUrl?: string;
  workspaceId?: string;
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

export function createCognitiveOsBackendCommandApi(
  options: CognitiveOsBackendApiOptions,
): CognitiveOsBackendCommandApi {
  const fetchFn = options.fetchFn ?? fetch;
  const workspaceId = options.workspaceId ?? defaultWorkspaceId;

  return {
    runCommand: async (command) => {
      const payload = await readJson<Omit<CognitiveOsBackendWorkflowCommandResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(commandPath(options.baseUrl, workspaceId, command), {
          method: 'POST',
          ...writeJson(commandBody(command)),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    runConnectorJob: async (jobId, commandOptions = {}) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendConnectorJobRunResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(connectorJobRunPath(options.baseUrl, jobId), {
          method: 'POST',
          ...writeJson({
            workspaceId,
            actor: commandOptions.actor,
          }),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    applyConnectorRemediation: async (jobId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendConnectorRemediationResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(connectorRemediationPath(options.baseUrl, workspaceId, jobId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    runBackendWorkerCycle: async (cycleOptions = {}) =>
      readJson<BackendWorkerCycleRun>(
        await fetchFn(backendWorkerRunCyclePath(options.baseUrl), {
          method: 'POST',
          ...writeJson({
            triggeredBy: cycleOptions.triggeredBy,
            workspaceIds: cycleOptions.workspaceIds,
          }),
        }),
      ),
    runAgentRuntimeTask: async (task) => {
      const payload = await readJson<Omit<CognitiveOsBackendAgentRuntimeRunResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(agentRuntimeRunPath(options.baseUrl, workspaceId), {
          method: 'POST',
          ...writeJson(task),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    generateDocumentAgentDraft: async (request) =>
      readJson<CognitiveOsBackendDocumentAgentDraftResponse>(
        await fetchFn(documentAgentDraftPath(options.baseUrl, workspaceId), {
          method: 'POST',
          ...writeJson(request),
        }),
      ),
    executeChannelWorkflowCommand: async (channelId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelWorkflowCommandResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelWorkflowCommandPath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    createChannelThread: async (channelId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelThreadResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelThreadPath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    createChannelDiscussion: async (channelId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelDiscussionResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelDiscussionPath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    pinChannelItem: async (channelId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelPinnedItemResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelPinPath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    createChannelListItemFromMessage: async (channelId, listId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelListItemResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelListItemFromMessagePath(options.baseUrl, workspaceId, channelId, listId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    createChannelCanvasBlockFromDiscussion: async (channelId, canvasId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendChannelCanvasBlockResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(channelCanvasBlockFromDiscussionPath(options.baseUrl, workspaceId, channelId, canvasId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    inviteChannelMember: async (channelId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelInvitationResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelInvitationPath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    addChannelAiRole: async (channelId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelInvitationResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelAiRolePath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    decideChannelInvitation: async (channelId, memberId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelInvitationResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelInvitationDecisionPath(options.baseUrl, workspaceId, channelId, memberId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    updateChannelMemberRole: async (channelId, memberId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelInvitationResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelMemberPath(options.baseUrl, workspaceId, channelId, memberId), {
          method: 'PATCH',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    removeChannelMember: async (channelId, memberId, input) => {
      const payload = await readJson<Omit<CognitiveOsBackendChannelInvitationResponse, 'snapshot'> & { snapshot: unknown }>(
        await fetchFn(channelMemberPath(options.baseUrl, workspaceId, channelId, memberId), {
          method: 'DELETE',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
    decideGovernanceApproval: async (outboxItemId, input) => {
      const payload = await readJson<
        Omit<CognitiveOsBackendGovernanceApprovalDecisionResponse, 'snapshot'> & { snapshot: unknown }
      >(
        await fetchFn(governanceApprovalDecisionPath(options.baseUrl, workspaceId, outboxItemId), {
          method: 'POST',
          ...writeJson(input),
        }),
      );

      return {
        ...payload,
        snapshot: normalizeCognitiveOsSnapshot(payload.snapshot),
      };
    },
  };
}

export function createCognitiveOsBackendResourceApi(
  options: CognitiveOsBackendApiOptions,
): CognitiveOsBackendResourceApi {
  const fetchFn = options.fetchFn ?? fetch;
  const workspaceId = options.workspaceId ?? defaultWorkspaceId;
  const load = async <T>(resourcePath: string) =>
    readJson<T>(await fetchFn(workspaceResourcePath(options.baseUrl, workspaceId, resourcePath)));
  const mutateResource = async <Row>(
    tableName: CognitiveOsBackendResourceTableName,
    method: 'PATCH' | 'POST' | 'PUT',
    body: unknown,
    resourceId?: string,
  ) => {
    const payload = await readJson<{ resource: Row }>(
      await fetchFn(genericResourcePath(options.baseUrl, workspaceId, tableName, resourceId), {
        method,
        ...writeJson(body),
      }),
    );

    return payload.resource;
  };

  return {
    getHealth: async () => readJson<CognitiveOsBackendHealth>(await fetchFn(backendHealthPath(options.baseUrl))),
    getReadiness: async () => readJson<CognitiveOsBackendReadiness>(await fetchFn(backendReadinessPath(options.baseUrl))),
    getApiContract: async () => readJson<CognitiveOsApiContract>(await fetchFn(apiContractPath(options.baseUrl))),
    getChannel: (channelId) => load<Channel>(`/channels/${encodeURIComponent(channelId)}`),
    listChannels: () => load<Channel[]>('/channels'),
    listChannelMembers: (channelId) => load<ChannelMember[]>(`/channels/${encodeURIComponent(channelId)}/members`),
    listAllChannelMessages: () => load<ChannelMessage[]>('/resources/channel_messages'),
    listChannelMessages: (channelId) =>
      load<ChannelMessage[]>(`/channels/${encodeURIComponent(channelId)}/messages`),
    createChannelMessage: async (channelId, input) =>
      readJson<CognitiveOsBackendChannelMessageResponse>(
        await fetchFn(channelMessagePath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      ),
    listAllCognitiveDiffs: () => load<CognitiveDiff[]>('/resources/cognitive_diffs'),
    listCognitiveDiffs: (channelId) =>
      load<CognitiveDiff[]>(`/channels/${encodeURIComponent(channelId)}/daily-diffs`),
    createDailyCognitiveDiff: async (channelId, input) =>
      readJson<CognitiveOsBackendDailyCognitiveDiffResponse>(
        await fetchFn(dailyCognitiveDiffPath(options.baseUrl, workspaceId, channelId), {
          method: 'POST',
          ...writeJson(input),
        }),
      ),
    listAllIdeas: () => load<IdeaRecord[]>('/resources/ideas'),
    listIdeas: (channelId) => load<IdeaRecord[]>(`/channels/${encodeURIComponent(channelId)}/ideas`),
    listProjectPackages: (channelId) =>
      load<ProjectInitiationPackage[]>(`/channels/${encodeURIComponent(channelId)}/project-packages`),
    listProjectHandoffs: () => load<ProjectHandoffPayload[]>('/project-handoffs'),
    listExternalInformationSources: () => load<ExternalInformationSource[]>('/resources/external_information_sources'),
    listExternalScannerJobs: () => load<ExternalScannerJob[]>('/resources/external_scanner_jobs'),
    listExternalInformationScanRuns: () =>
      load<ExternalInformationScanRun[]>('/resources/external_information_scan_runs'),
    listAgentRuntimeRuns: () => load<AgentRuntimeRun[]>('/resources/agent_runtime_runs'),
    listAgentTraces: () => load<AgentTrace[]>('/resources/agent_traces'),
    listInnovationOperations: () => load<CognitiveOsBackendInnovationOperations>('/operations/innovation'),
    listWorkerOperations: () => load<CognitiveOsBackendWorkerOperations>('/worker-operations'),
    listResources: async <TableName extends CognitiveOsBackendResourceTableName>(tableName: TableName) =>
      readJson<Array<CognitiveOsBackendResourceRow<TableName>>>(
        await fetchFn(genericResourcePath(options.baseUrl, workspaceId, tableName)),
      ),
    getResource: async <TableName extends CognitiveOsBackendResourceTableName>(tableName: TableName, resourceId: string) =>
      readJson<CognitiveOsBackendResourceRow<TableName>>(
        await fetchFn(genericResourcePath(options.baseUrl, workspaceId, tableName, resourceId)),
      ),
    upsertResource: <Row = unknown>(
      tableName: CognitiveOsBackendResourceTableName,
      row: Row,
      resourceId?: string,
    ) => mutateResource<Row>(tableName, resourceId ? 'PUT' : 'POST', row, resourceId),
    patchResource: <Row = unknown>(
      tableName: CognitiveOsBackendResourceTableName,
      resourceId: string,
      patch: Partial<Row>,
    ) => mutateResource<Row>(tableName, 'PATCH', patch, resourceId),
    deleteResource: async <Row = unknown>(
      tableName: CognitiveOsBackendResourceTableName,
      resourceId: string,
    ) =>
      readJson<{ resource?: Row }>(
        await fetchFn(genericResourcePath(options.baseUrl, workspaceId, tableName, resourceId), {
          method: 'DELETE',
        }),
      ).then((payload) => payload.resource),
    runResourceMutationBatch: async (request) =>
      readJson<{ receipt: BackendResourceMutationBatchReceipt; idempotentReplay?: boolean }>(
        await fetchFn(resourceMutationBatchPath(options.baseUrl, workspaceId), {
          method: 'POST',
          ...writeJson(request),
        }),
      ).then((payload) => ({
        ...payload.receipt,
        ...(payload.idempotentReplay === undefined ? {} : { idempotentReplay: payload.idempotentReplay }),
      })),
    mintAdminApprovalToken: async (request) =>
      readJson<AdminApprovalToken>(
        await fetchFn(adminApprovalTokenPath(options.baseUrl, workspaceId), {
          method: 'POST',
          ...writeJson(request),
        }),
      ),
    loadPostLaunchReview: async (ideaId, targetSystem) =>
      readJson<CognitiveOsBackendPostLaunchReviewBundle>(
        await fetchFn(postLaunchReviewPath(options.baseUrl, workspaceId, ideaId, targetSystem)),
      ),
    queryKnowledgeIntegration: async (request) =>
      readJson<CognitiveOsBackendKnowledgeIntegrationQueryResponse>(
        await fetchFn(knowledgeIntegrationQueryPath(options.baseUrl, workspaceId), {
          method: 'POST',
          ...writeJson(request),
        }),
      ),
    validatePlaneConnector: async (config) =>
      readJson<PlaneConnectorValidationResult>(
        await fetchFn(planeConnectorValidatePath(options.baseUrl), {
          method: 'POST',
          ...writeJson(config),
        }),
      ),
    validateJiraConnector: async (config) =>
      readJson<JiraConnectorValidationResult>(
        await fetchFn(jiraConnectorValidatePath(options.baseUrl), {
          method: 'POST',
          ...writeJson(config),
        }),
      ),
    dryRunAgentModelRoute: async (request) =>
      readJson<AgentModelDryRunResult>(
        await fetchFn(agentModelRouteDryRunPath(options.baseUrl, workspaceId, request.workload), {
          method: 'POST',
          ...writeJson(request),
        }),
      ),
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
