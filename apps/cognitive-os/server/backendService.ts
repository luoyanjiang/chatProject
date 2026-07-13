import { createHash } from 'node:crypto';

import type { RealtimeEvent } from './realtimeBus';

import { isNexaosIntegrationAuditEvent, type AuditExportIntegrationFilter } from '../src/domain/auditExportFilters';
import { buildBackendResourceCatalog } from '../src/domain/backendResources';
import {
  buildDocumentAgentBusinessContext,
  type DocumentAgentBusinessContext,
} from '../src/domain/documentAgentBusinessContext';
import {
  authorizeEnterpriseAction,
  buildAuditEventFromEnterpriseDecision,
  type EnterpriseAuthorizationDecision,
  type EnterprisePermissionAction,
  type EnterpriseResourceRef,
  type EnterpriseRoleBinding,
} from '../src/domain/enterpriseAccess';
import {
  buildWorkspaceUsersFromChannelMembers,
  createAdminApprovalToken,
  resolveChannelAccessContext,
  verifyAdminApprovalToken,
} from '../src/domain/identityAccess';
import type { CognitiveOsSnapshot } from '../src/domain/mockApi';
import {
  BackendResourceMutationBatchError,
  runBackendResourceMutationBatch,
  type BackendResourceMutationApi,
  type BackendResourceMutationBatchReceipt,
  type BackendResourceMutationStep,
} from '../src/domain/backendResourceMutations';
import type {
  AuditEvent,
  AgentFeedbackRating,
  AgentFeedbackRecord,
  AgentRuntimeRun,
  AgentRecommendationProposal,
  AgentRuntimeResearchArtifact,
  Channel,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelHuddleNote,
  ChannelList,
  ChannelKnowledgePacket,
  ChannelListItem,
  ChannelMember,
  ChannelMessage,
  ChannelMessageAttachmentInput,
  ChannelPinnedItem,
  ChannelThread,
  ChannelWorkflowContextScope,
  ChannelWorkflowDraft,
  ChannelWorkflowScheduleConfig,
  ChannelWorkflowStepButton,
  ChannelWorkflowStepDetail,
  CognitiveDiff,
  ContextSignalProjection,
  ContextSignalSeverity,
  ContextSnapshotProjection,
  ExternalInformationScanRun,
  ExternalInformationSource,
  ExternalScannerJob,
  ExternalScannerResultPacket,
  KnowledgeInteractionRecord,
  Opportunity,
  PersonalAgentWorkflowDraftSubmissionReceipt,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
  ProjectInitiationPackage,
  ProjectManagementTargetSystem,
  ProductionWorkOrderTransition,
  Signal,
} from '../src/domain/types';
import {
  createChannelWorkflowPublishApprovalOutboxItem,
  createGovernanceApprovalOutboxItem,
  enqueueWorkflowOutboxItems,
  runWorkflowOutboxWorkerBatch,
  transitionWorkflowOutboxItem,
  type WorkflowOutboxItem,
  type WorkflowOutboxTargetSystem,
  type WorkflowOutboxWorkerOutcome,
} from '../src/domain/workflowOutbox';
import {
  applyActionDecision,
  applyAgentResearchArtifactAcceptance,
  applyApprovedActionIdeaPromotion,
  applyChannelIdeaCandidateReview,
  applyChannelKnowledgePacketReview,
  applyIdeaResearchCompletion,
  applyIdeaOwnerAssignment,
  applyKnowledgePlatformCallback,
  applyLearningLoopImpact,
  applyProductionWorkOrderTransition,
  applyProjectPackageApproval,
  applyProjectPackageSubmission,
  applyReviewKnowledgeIntakeSync,
  applyResearchPlaybookTaskActionQueue,
  applyWorkOrderLearningSync,
  applyValidationExperimentActionQueue,
} from '../src/domain/workflowCommands';
import type { ExperimentCard } from '../src/domain/validationLab';
import type { ResearchPlaybookTask } from '../src/domain/researchPlaybooks';
import type { KnowledgePlatformCallback } from '../src/domain/knowledgePlatformContract';
import {
  dryRunAgentModelRoute,
  type AgentModelDryRunRequest,
} from '../src/domain/agentModelSettings';
import {
  buildChannelIdeaCandidate,
  buildChannelKnowledgePacket,
  buildChannelSummarySnapshot,
  buildChannelWorkspace,
  buildAgentTraceProjection,
  buildIdeaResearchDossier,
  buildLearningLoopReview,
  buildProductionPipeline,
  buildProductionWorkOrders,
  buildProjectInitiationPackage,
  buildWorkOrderLearningEntries,
  evaluateProjectQualityGate,
} from '../src/domain/selectors';
import { buildWorkerHealthProbe, buildWorkerOperationsOverview } from '../src/domain/workerOperations';
import { applyConnectorRemediationAction } from '../src/domain/connectorRemediation';
import { buildWorkerOperationsPrometheusMetrics } from '../src/domain/productionMetrics';
import { acceptExternalScannerResultPacket } from '../src/domain/channelInsights';
import {
  downgradeExternalScannerResultPacketV2,
  isExternalScannerResultPacketV2,
} from '../src/domain/externalScannerContract';
import {
  addAiRoleToChannel,
  decideChannelMemberInvitation,
  inviteHumanMemberToChannel,
  removeChannelMemberFromChannel,
  updateChannelAiRole,
  updateChannelMemberRole,
  type ChannelParticipantMutationResult,
} from '../src/domain/channelParticipants';
import { applyGovernanceApprovalDecision } from '../src/domain/governanceApproval';
import {
  createBackendChannelMessage,
  deleteChannelMessage,
  editChannelMessage,
  resolveChannelMessageReactionLabel,
  toggleChannelMessageReaction,
  toggleChannelMessageUserFlag,
  type ChannelMessageUserFlag,
} from '../src/domain/channelMessages';
import { buildChannelDiscussion } from '../src/domain/channelDiscussions';
import {
  buildChannelHuddleNote,
  buildChannelListItemsFromHuddleNote,
  buildOpportunitiesFromHuddleNote,
} from '../src/domain/channelHuddleNotes';
import {
  buildChannelWorkflowDraftSave,
  buildChannelWorkflowExecutionDecision,
  buildChannelWorkflowFormResponseMessageContent,
  buildChannelWorkflowManagerDecision,
  buildChannelWorkflowPostActionEffects,
  buildChannelWorkflowRunRecord,
  buildChannelWorkflowSendMessageEffects,
  channelWorkflowDraftCanObserveChannel,
  findUnauthorizedChannelWorkflowReadChannelIds,
  buildPersonalAgentWorkflowDraftSave,
  isChannelWorkflowDraftRunnable,
  isChannelWorkflowScheduleDue,
  normalizeChannelWorkflowStepDetails,
  type PersonalAgentWorkflowDraftNode,
  type ChannelWorkflowExecutionDecision,
  retryChannelWorkflowRun,
  submitChannelWorkflowFormResponse,
} from '../src/domain/channelWorkflowDrafts';
import {
  normalizeGeneratedWorkflowCandidate,
  summarizeGeneratedWorkflowRisk,
  validateGeneratedWorkflowCandidate,
  type WorkflowGenerationCandidate,
  type WorkflowGenerationModelOutput,
} from '../src/domain/workflowGeneration';
import { buildSignalHubSearchAnswerReadModel } from '../src/domain/signalHubSearchAnswerReadModel';
import {
  buildWorkflowFailureRemediation,
  buildWorkflowReliabilityRecord,
  upsertWorkflowReliabilityRecord,
} from './workflowRunOperations';
import { buildChannelPinnedItem, upsertChannelPinnedItem } from '../src/domain/channelPins';
import { buildChannelThread, markChannelThreadRead, toggleChannelThreadFollow } from '../src/domain/channelThreads';
import { buildChannelThreadReadReceiptEvents } from '../src/domain/readReceiptEvents';
import { createDefaultChannelPreference, type ChannelNotificationLevel } from '../src/domain/workspaceNavigation';
import {
  createChannelCanvasBlockFromDiscussion,
  createChannelListItemFromMessage,
  type ChannelCanvasBlockCreationResult,
  type ChannelListItemCreationResult,
} from '../src/domain/channelWorkArtifacts';
import { buildChannelWorkArtifactGovernanceDiscovery } from '../src/domain/channelWorkArtifactGovernance';
import type { ChannelWorkflowCommandId } from '../src/domain/channelWorkflowCommands';
import {
  buildChannelCommandIdeaCandidate,
  buildChannelCommandResearchTask,
} from '../src/domain/channelWorkflowCommandExecutions';
import { createDailyCognitiveDiff } from '../src/domain/dailyCognitiveDiffs';
import { evaluateGovernanceEnforcement, type GovernanceEnforcementDecision } from '../src/domain/governanceEnforcement';
import {
  applyProjectManagementStatusCallback,
  type ProjectManagementStatusCallback,
} from '../src/domain/projectManagementStatusCallback';
import { createManualSignalFromChannelMessage } from '../src/domain/opportunitySignals';
import {
  runGenericProjectManagementAdapter,
  type GenericProjectManagementAdapterConfig,
} from './connectors/genericProjectManagementAdapter';
import {
  mapJiraIssueWebhookToProjectManagementStatusCallback,
  runJiraProjectManagementAdapter,
  validateJiraProjectManagementAdapterConfig,
  type JiraProjectManagementAdapterConfig,
} from './connectors/jiraProjectManagementAdapter';
import {
  createKnowledgeIntegrationApiClient,
  type KnowledgeIntegrationQueryMode,
} from './knowledgeIntegrationApiClient';
import {
  createOntoCoreClient,
  extractOntoCoreRids,
  type OntoCoreCallerIdentity,
} from './ontocoreClient';
import type { KnowledgeIntegrationApiAuth } from './knowledgePlatformIntakeSyncService';
import {
  materializeAgentModelCredentials,
  materializeJiraProjectManagementAdapterConfig,
  type SecretResolver,
} from './secretResolver';
import {
  isEnterprisePrincipalType,
  readEnterpriseRequestIdentity,
  RequestIdentityError,
  type BackendRequestIdentity,
} from './requestIdentity';
import {
  runPlaneProjectManagementAdapter,
  validatePlaneProjectManagementAdapterConfig,
  type PlaneProjectManagementAdapterConfig,
} from './connectors/planeProjectManagementAdapter';
import {
  applyConnectorJobResultToSnapshot,
  findConnectorJobEntry,
} from './backendConnectorJobs';
import { runCognitiveOsBackendWorkerCycle } from './backendWorker';
import { runCognitiveOsAgentRuntimeTask, type CognitiveOsAgentRuntimeTaskKind } from './agentRuntime';
import {
  applyAgentHubHitlPassbackToRun,
  buildAgentHubHitlIdempotencyKey,
  buildAgentHubHitlPassbackAuditEvent,
  buildAgentHubHumanInputRequest,
  parseAgentHubHitlDecisionBody,
  type AgentHubHitlDecisionBody,
} from './agentHubHitlPassback';
import { buildCognitiveOsApiContract } from './apiContract';
import { buildPostLaunchReviewBundle } from './learningLoopService';
import {
  knowledgeCallbackSignatureHeader,
  knowledgeCallbackTimestampHeader,
  verifyKnowledgeCallbackSignature,
} from './knowledgeCallbackSecurity';
import {
  buildAgentHubExecutionMessageContent,
  buildAgentHubExecutionRequest,
  buildAgentHubReplyMessageContent,
  buildAgentHubRunInputRefs,
  buildEvolutionSignalMessageContent,
  buildOntologyChangeChannelMessageContent,
  buildOntologyChangeJiraIssueInput,
  buildOntologyChangeSlackText,
  mapGitHubWebhookToExecutionTrigger,
  mapJiraWebhookToExecutionTrigger,
  selectChannelContractAgent,
  type AgentHubExecutionRepliedEvent,
  type AgentHubExecutionStatusChangedEvent,
  type AgentHubWebhookEvent,
  type ExternalWebhookExecutionTrigger,
} from './nexaosIntegrationContract';
import { verifyRawWebhookSignature } from './rawWebhookSecurity';
import {
  SnapshotResourceRepository,
  resourceTableNames,
  type CognitiveOsResourceRepository,
  type ResourceRowByTable,
  type ResourceTableName,
} from './resourceRepository';
import { buildPostgresProductionMigrations } from './postgresResourceRepository';
import { MemoryWorkspaceStore, type WorkspaceStore } from './workspaceStore';

export interface CognitiveOsBackendServiceOptions {
  store?: WorkspaceStore;
  enterpriseAccess?: {
    tenantId: string;
    roleBindings: EnterpriseRoleBinding[];
    defaultActorId?: string;
  };
  genericConnector?: Omit<GenericProjectManagementAdapterConfig, 'now'>;
  jiraConnector?: Omit<JiraProjectManagementAdapterConfig, 'now'>;
  knowledgeIntegration?: {
    auth?: KnowledgeIntegrationApiAuth;
    baseUrl?: string;
    fetchFn?: typeof fetch;
  };
  /** OntoCore 数据面出站（实体解析）；未配置 baseUrl 时优雅降级为 configured:false。 */
  ontocore?: {
    baseUrl?: string;
    serviceToken?: string;
    fetchFn?: typeof fetch;
  };
  agentHub?: {
    baseUrl?: string;
    serviceJwt?: string;
    webhookSecret?: string;
    fetchFn?: typeof fetch;
  };
  githubWebhookSecret?: string;
  knowledgeCallbackSharedSecret?: string;
  openAiDocumentAgent?: {
    apiKey?: string;
    baseUrl?: string;
    chatCompletionsUrl?: string;
    fetchFn?: typeof fetch;
    model?: string;
  };
  planeConnector?: Omit<PlaneProjectManagementAdapterConfig, 'now'>;
  projectManagementCallbackSharedSecret?: string;
  slackFanout?: {
    baseUrl?: string;
    botToken?: string;
    channelId?: string;
    fetchFn?: typeof fetch;
  };
  secretResolver?: SecretResolver;
  now?: () => string;
  resourceRepository?: CognitiveOsResourceRepository;
  /**
   * Phase 1 消息实时投递：消息持久化成功后经此扇出实时事件（见 realtimeBus.ts）。
   * 未提供时（如快照模式 / 单测）静默跳过——不影响持久化与响应。
   */
  realtimePublish?: (event: RealtimeEvent) => void;
}

export interface CognitiveOsBackendService {
  handle: (request: Request) => Promise<Response>;
}

const defaultWorkspaceId = 'default';

const corsHeaders = {
  'access-control-allow-headers':
    [
      'content-type',
      'authorization',
      'idempotency-key',
      'x-cognitive-os-actor',
      'x-cognitive-os-actor-type',
      'x-cognitive-os-service-account',
      'x-cognitive-os-service-account-id',
      'x-cognitive-os-signature',
      'x-cognitive-os-tenant-id',
      'x-cognitive-os-timestamp',
      'x-cognitive-os-verified-jwt-claims',
      'x-cognitive-os-workspace-id',
      'x-cognitive-os-channel-id',
      'x-agenthub-signature',
      'x-github-delivery',
      'x-github-event',
      'x-hub-signature-256',
      'x-jira-signature',
    ].join(', '),
  'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'access-control-allow-origin': '*',
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'content-type': 'application/json',
    },
  });

const textResponse = (body: string, status = 200, contentType = 'text/plain; charset=utf-8') =>
  new Response(body, {
    status,
    headers: {
      ...corsHeaders,
      'content-type': contentType,
    },
  });

const emptyResponse = (status = 204) =>
  new Response(null, {
    status,
    headers: corsHeaders,
  });

const readJsonBody = async <T>(request: Request): Promise<T | undefined> => {
  const text = await request.text();

  return parseJsonBodyText<T>(text);
};

const parseJsonBodyText = <T>(text: string): T | undefined => {

  if (!text.trim()) {
    return undefined;
  }

  return JSON.parse(text) as T;
};

type DocumentAgentDraftRequestBody = {
  businessContext?: DocumentAgentBusinessContext;
  collaborators?: Array<{
    focus?: unknown;
    label?: unknown;
    type?: unknown;
  }>;
  conversationMessages?: Array<{
    content?: unknown;
    role?: unknown;
  }>;
  contextBlocks?: Array<{
    body?: unknown;
    title?: unknown;
  }>;
  documentTitle?: unknown;
  roleFocus?: unknown;
  roleLabel?: unknown;
  userPrompt?: unknown;
};

/**
 * 归一化后的文档 Agent 请求体：除 `businessContext`（可选、为空即省略）外所有字段均已就绪。
 * `businessContext` 缺省时提示词与历史版本逐字节一致。
 */
type NormalizedDocumentAgentDraftBody = Required<Omit<DocumentAgentDraftRequestBody, 'businessContext'>> &
  Pick<DocumentAgentDraftRequestBody, 'businessContext'>;

type OpenAiResponsesApiPayload = {
  output?: Array<{
    content?: Array<{
      text?: unknown;
      type?: unknown;
    }>;
  }>;
  output_text?: unknown;
};

type OpenAiChatCompletionsApiPayload = {
  choices?: Array<{
    message?: {
      content?: unknown;
    };
  }>;
};

const openAiDocumentAgentDefaultModels = ['gpt-5.2', 'gpt-5.2-chat-latest', 'gpt-4o-mini', 'gpt-4.1-mini'];

const normalizeDocumentAgentText = (value: unknown, fallback = '') =>
  typeof value === 'string' && value.trim() ? value.trim() : fallback;

const normalizeDocumentAgentConversationMessages = (value: DocumentAgentDraftRequestBody['conversationMessages']) =>
  (Array.isArray(value) ? value : [])
    .slice(0, 12)
    .map((message) => ({
      content: normalizeDocumentAgentText(message.content).slice(0, 1200),
      role: message.role === 'assistant' ? 'assistant' : 'user',
    }))
    .filter((message) => message.content.length > 0);

const normalizeDocumentAgentCollaborators = (value: DocumentAgentDraftRequestBody['collaborators']) =>
  (Array.isArray(value) ? value : [])
    .slice(0, 16)
    .map((collaborator) => ({
      focus: normalizeDocumentAgentText(collaborator.focus).slice(0, 400),
      label: normalizeDocumentAgentText(collaborator.label).slice(0, 80),
      type: collaborator.type === 'agent' ? ('agent' as const) : ('user' as const),
    }))
    .filter((collaborator) => collaborator.label.length > 0);

const resolveOpenAiDocumentAgentModels = (configuredModel?: string) => {
  const models = (configuredModel?.trim() ? configuredModel.split(',') : openAiDocumentAgentDefaultModels)
    .map((item) => item.trim())
    .filter(Boolean);

  return Array.from(new Set(models));
};

const renderDocumentAgentBusinessContextSection = (businessContext: DocumentAgentBusinessContext): string[] => {
  const sections: string[] = [];

  const priorityRankings = businessContext.priorityRankings ?? [];
  if (priorityRankings.length > 0) {
    sections.push(
      '优先级排名（RICE/委员会评分，rank 越小越靠前）：',
      ...priorityRankings.map(
        (entry) => `${entry.rank}. ${entry.title}（评分 ${entry.score}，状态 ${entry.status || '未知'}）`,
      ),
    );
  }

  const evidenceSignals = businessContext.evidenceSignals ?? [];
  if (evidenceSignals.length > 0) {
    sections.push(
      '证据强度（项目/机会 → 证据条数）：',
      ...evidenceSignals.map((entry) => `${entry.label}：${entry.evidenceCount} 条证据`),
    );
  }

  const ontoCoreEntities = businessContext.ontoCoreEntities ?? [];
  if (ontoCoreEntities.length > 0) {
    sections.push(
      'OntoCore 解析实体：',
      ...ontoCoreEntities.map((entity) => {
        const keyProps = entity.keyProps
          .map((prop) => `${prop.label}=${prop.value}`)
          .filter((prop) => prop.length > 1)
          .join('、');
        const summary = entity.summary ? `：${entity.summary}` : '';
        const keyPropsSuffix = keyProps ? `（${keyProps}）` : '';
        return `${entity.displayName}${summary}${keyPropsSuffix}`;
      }),
    );
  }

  const retrospectiveLearnings = businessContext.retrospectiveLearnings ?? [];
  if (retrospectiveLearnings.length > 0) {
    sections.push(
      '复盘学习：',
      ...retrospectiveLearnings.map((entry) =>
        entry.summary ? `${entry.title}：${entry.summary}` : `${entry.title}`,
      ),
    );
  }

  if (sections.length === 0) {
    return [];
  }

  return [
    '业务上下文（请据此让草案贴合真实业务状态）：',
    ...sections,
    '请在生成草案时主动结合上述优先级、证据强度、OntoCore 实体与复盘学习，让结论与当前业务状态一致。',
  ];
};

const buildDocumentAgentPrompt = (body: NormalizedDocumentAgentDraftBody) => {
  const contextLines = body.contextBlocks
    .slice(0, 8)
    .map((block, index) => {
      const title = normalizeDocumentAgentText(block.title, `段落 ${index + 1}`);
      const content = normalizeDocumentAgentText(block.body, '暂无正文').slice(0, 1200);
      return `${index + 1}. ${title}\n${content}`;
    })
    .join('\n\n');
  const conversationLines = body.conversationMessages
    .map((message) => `${message.role === 'assistant' ? 'Agent' : '用户'}：${message.content}`)
    .join('\n');
  const collaboratorLines = body.collaborators
    .map((collaborator) =>
      collaborator.focus
        ? `${collaborator.label}（${collaborator.type === 'agent' ? 'Agent' : '用户'}）：${collaborator.focus}`
        : `${collaborator.label}（${collaborator.type === 'agent' ? 'Agent' : '用户'}）`,
    )
    .join('\n');

  const lines = [
    '你是 SignalHub 文档内的角色 Agent，会像 Notion AI 一样先理解用户意图，再产生可直接写入文档的内容。',
    '请用简洁、可执行的中文输出一段安全 HTML 片段，只允许使用 p、strong、em、ul、ol、li、br、span、s 标签。',
    '不要输出 Markdown，不要输出完整 HTML 页面，不要解释你调用了模型。',
    '',
    `角色：${body.roleLabel}`,
    `角色关注点：${body.roleFocus}`,
    `当前文档：${body.documentTitle}`,
    `用户指令：${body.userPrompt}`,
    '',
    '当前讨论参与者：',
    collaboratorLines || '你（用户）',
    '',
    '对话历史：',
    conversationLines || '暂无对话历史。',
    '',
    '当前文档上下文：',
    contextLines || '暂无上下文。',
  ];

  // 仅当携带业务上下文且渲染出内容时追加；缺省/为空时逐字节保持与历史提示词一致。
  const businessContextLines = body.businessContext
    ? renderDocumentAgentBusinessContextSection(body.businessContext)
    : [];
  if (businessContextLines.length > 0) {
    lines.push('', ...businessContextLines);
  }

  return lines.join('\n');
};

const extractOpenAiResponsesText = (payload: OpenAiResponsesApiPayload) => {
  if (typeof payload.output_text === 'string' && payload.output_text.trim()) {
    return payload.output_text.trim();
  }

  const text = payload.output
    ?.flatMap((item) => item.content ?? [])
    .map((content) => (typeof content.text === 'string' ? content.text : ''))
    .filter(Boolean)
    .join('\n')
    .trim();

  return text || undefined;
};

const extractOpenAiChatCompletionsText = (payload: OpenAiChatCompletionsApiPayload) => {
  const text = payload.choices
    ?.map((choice) => (typeof choice.message?.content === 'string' ? choice.message.content : ''))
    .filter(Boolean)
    .join('\n')
    .trim();

  return text || undefined;
};

const shouldRetryDocumentAgentModel = (status: number, attemptedModels: string[], models: string[]) =>
  status >= 500 && attemptedModels.length < models.length;

const hasDocumentAgentQueryApiKey = (value: string) => {
  try {
    return Boolean(new URL(value).searchParams.get('api_key'));
  } catch {
    return value.includes('api_key=');
  }
};

/**
 * OpenAI 文本补全的共享调用核心（文档 Agent 草案 与 战略层场景建议 共用）：
 * 复用同一套配置解析（apiKey / chatCompletionsUrl / baseUrl / model 列表 / fetchFn）、
 * Responses + Chat Completions 请求、按 5xx 逐个回退备用模型、错误归一。返回可判定的结构化结果，
 * 由各调用方按自身响应契约拼装（文档 Agent 的 content 与场景建议的 advice 语义不同）。
 * 未配置 apiKey/chatCompletionsUrl 时返回 `unconfigured`，由调用方给出各自的 503 优雅降级信号。
 */
type OpenAiTextCompletionResult =
  | { status: 'unconfigured' }
  | {
      status: 'success';
      attemptedModels: string[];
      content: string;
      model: string;
      provider: 'openai' | 'openai-compatible-chat';
    }
  | { status: 'model_error'; attemptedModels: string[]; error: string; model: string }
  | { status: 'exhausted'; attemptedModels: string[]; error: string };

const runOpenAiTextCompletion = async ({
  config,
  prompt,
}: {
  config: CognitiveOsBackendServiceOptions['openAiDocumentAgent'];
  prompt: string;
}): Promise<OpenAiTextCompletionResult> => {
  const apiKey = config?.apiKey?.trim();
  const chatCompletionsUrl = config?.chatCompletionsUrl?.trim();
  if (!apiKey && !chatCompletionsUrl) {
    return { status: 'unconfigured' };
  }

  const baseUrl = (config?.baseUrl?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const models = resolveOpenAiDocumentAgentModels(config?.model);
  const fetchFn = config?.fetchFn ?? fetch;
  const attemptedModels: string[] = [];
  const provider: 'openai' | 'openai-compatible-chat' = chatCompletionsUrl ? 'openai-compatible-chat' : 'openai';
  const shouldSendAuthorizationHeader = Boolean(apiKey && !(
    chatCompletionsUrl && hasDocumentAgentQueryApiKey(chatCompletionsUrl)
  ));
  let lastErrorMessage = chatCompletionsUrl
    ? 'OpenAI-compatible Chat Completions request failed.'
    : 'OpenAI Responses API request failed.';

  for (const model of models) {
    attemptedModels.push(model);
    let response: Response;
    try {
      const requestUrl = chatCompletionsUrl || `${baseUrl}/responses`;
      const headers: Record<string, string> = {
        'content-type': 'application/json',
      };
      if (shouldSendAuthorizationHeader && apiKey) {
        headers.authorization = `Bearer ${apiKey}`;
      }
      response = await fetchFn(requestUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(
          chatCompletionsUrl
            ? {
                messages: [
                  {
                    content: prompt,
                    role: 'user',
                  },
                ],
                model,
              }
            : {
                input: prompt,
                model,
              },
        ),
      });
    } catch (error) {
      lastErrorMessage = error instanceof Error ? error.message : lastErrorMessage;
      continue;
    }

    if (!response.ok) {
      let errorMessage = chatCompletionsUrl
        ? `OpenAI-compatible Chat Completions failed with HTTP ${response.status}`
        : `OpenAI Responses API failed with HTTP ${response.status}`;
      try {
        const errorPayload = (await response.clone().json()) as { error?: { message?: unknown } };
        if (typeof errorPayload.error?.message === 'string') {
          errorMessage = chatCompletionsUrl
            ? `OpenAI-compatible Chat Completions: ${errorPayload.error.message}`
            : `OpenAI Responses API: ${errorPayload.error.message}`;
        }
      } catch {
        errorMessage = chatCompletionsUrl
          ? `OpenAI-compatible Chat Completions failed with HTTP ${response.status}`
          : `OpenAI Responses API failed with HTTP ${response.status}`;
      }

      lastErrorMessage = errorMessage;
      if (shouldRetryDocumentAgentModel(response.status, attemptedModels, models)) {
        continue;
      }

      return { status: 'model_error', attemptedModels, error: errorMessage, model };
    }

    const payload = await response.json();
    const content = chatCompletionsUrl
      ? extractOpenAiChatCompletionsText(payload as OpenAiChatCompletionsApiPayload)
      : extractOpenAiResponsesText(payload as OpenAiResponsesApiPayload);
    if (!content) {
      lastErrorMessage = chatCompletionsUrl
        ? 'OpenAI-compatible Chat Completions returned no text content.'
        : 'OpenAI Responses API returned no text content.';
      continue;
    }

    return { status: 'success', attemptedModels, content, model, provider };
  }

  return { status: 'exhausted', attemptedModels, error: lastErrorMessage };
};

const generateOpenAiDocumentAgentDraft = async ({
  body,
  options,
}: {
  body: NormalizedDocumentAgentDraftBody;
  options: CognitiveOsBackendServiceOptions;
}) => {
  const result = await runOpenAiTextCompletion({
    config: options.openAiDocumentAgent,
    prompt: buildDocumentAgentPrompt(body),
  });

  if (result.status === 'unconfigured') {
    return jsonResponse({ error: 'OPENAI_API_KEY is required for ChatGPT document agent generation.' }, 503);
  }
  if (result.status === 'success') {
    return jsonResponse({
      attemptedModels: result.attemptedModels,
      content: result.content,
      model: result.model,
      provider: result.provider,
    });
  }
  if (result.status === 'model_error') {
    return jsonResponse({ attemptedModels: result.attemptedModels, error: result.error, model: result.model }, 502);
  }

  return jsonResponse({ attemptedModels: result.attemptedModels, error: result.error }, 502);
};

// 战略层「AI 建议」场景建议：复用上面的 OpenAI 调用核心（runOpenAiTextCompletion），
// 输入是各场景「可判定模型」已算出的结论 + 业务上下文的紧凑序列化，输出是补充性咨询文本。
// 确定性模型仍是主内容；这里只在其之上追加建议，未配置时由调用方回退到本地规则（诚实标注）。
type ScenarioAdviceScenario = 'strategy' | 'feasibility' | 'iteration';

type ScenarioAdviceRequestBody = {
  businessContext?: DocumentAgentBusinessContext;
  contextSummary?: unknown;
  items?: Array<{
    detail?: unknown;
    metrics?: unknown;
    title?: unknown;
  }>;
  scenario?: unknown;
};

type NormalizedScenarioAdviceBody = {
  businessContext?: DocumentAgentBusinessContext;
  contextSummary: string;
  items: Array<{ detail: string; metrics: string[]; title: string }>;
  scenario: ScenarioAdviceScenario;
};

const scenarioAdviceScenarioValues = new Set<ScenarioAdviceScenario>(['strategy', 'feasibility', 'iteration']);

const isScenarioAdviceScenario = (value: unknown): value is ScenarioAdviceScenario =>
  typeof value === 'string' && scenarioAdviceScenarioValues.has(value as ScenarioAdviceScenario);

const scenarioAdviceScenarioLabels: Record<ScenarioAdviceScenario, string> = {
  strategy: '战略拆解',
  feasibility: '可行性评估',
  iteration: '迭代',
};

const scenarioAdviceScenarioGuidance: Record<ScenarioAdviceScenario, string> = {
  strategy: '你在看「一句公司战略拆成必赢战役」的结果，请就战役取舍、机会覆盖与排期给出补充建议。',
  feasibility:
    '你在看「候选立项的四维可行性评分与 go / hold / no-go 建议」，请就补齐证据、控风险与立项取舍给出补充建议。',
  iteration: '你在看「数据分析 + 执行健康折算出的迭代提案」，请就下一步调整、升级或沉淀给出补充建议。',
};

const normalizeScenarioAdviceItems = (value: ScenarioAdviceRequestBody['items']) =>
  (Array.isArray(value) ? value : [])
    .slice(0, 8)
    .map((item) => ({
      detail: normalizeDocumentAgentText(item?.detail).slice(0, 400),
      metrics: (Array.isArray(item?.metrics) ? item.metrics : [])
        .slice(0, 6)
        .map((metric) => normalizeDocumentAgentText(metric).slice(0, 120))
        .filter((metric) => metric.length > 0),
      title: normalizeDocumentAgentText(item?.title).slice(0, 160),
    }))
    .filter((item) => item.title.length > 0);

const buildScenarioAdvicePrompt = (body: NormalizedScenarioAdviceBody): string => {
  const itemLines = body.items.map((item, index) => {
    const detail = item.detail ? `：${item.detail}` : '';
    const metrics = item.metrics.length > 0 ? `（指标：${item.metrics.join('、')}）` : '';
    return `${index + 1}. ${item.title}${detail}${metrics}`;
  });

  const lines = [
    '你是 SignalHub 战略层的 AI 顾问，会在既有「可判定模型」算出的结论之上，给出简洁、可执行的中文补充建议。',
    scenarioAdviceScenarioGuidance[body.scenario],
    '下面的确定性结论是主内容、已由模型算出，请勿否定或重算；你的建议是对它的补充咨询层，且必须与这些结论一致。',
    '请直接输出 2-4 条可执行建议，用简短的中文短句，不要输出 Markdown 代码块，不要解释你调用了模型。',
    '',
    `场景：${scenarioAdviceScenarioLabels[body.scenario]}`,
    `场景说明：${body.contextSummary || '暂无场景说明。'}`,
    '',
    '既有确定性结论（模型已算出，作为主内容）：',
    ...(itemLines.length > 0 ? itemLines : ['暂无确定性结论条目。']),
  ];

  // 仅当携带业务上下文且渲染出内容时追加；复用文档 Agent 的业务上下文渲染器（G3 回喂）。
  const businessContextLines = body.businessContext
    ? renderDocumentAgentBusinessContextSection(body.businessContext)
    : [];
  if (businessContextLines.length > 0) {
    lines.push('', ...businessContextLines);
  }

  return lines.join('\n');
};

const generateOpenAiScenarioAdvice = async ({
  body,
  options,
}: {
  body: NormalizedScenarioAdviceBody;
  options: CognitiveOsBackendServiceOptions;
}) => {
  const result = await runOpenAiTextCompletion({
    config: options.openAiDocumentAgent,
    prompt: buildScenarioAdvicePrompt(body),
  });

  if (result.status === 'unconfigured') {
    return jsonResponse({ error: 'OPENAI_API_KEY is required for scenario advice generation.' }, 503);
  }
  if (result.status === 'success') {
    return jsonResponse({
      advice: result.content,
      attemptedModels: result.attemptedModels,
      model: result.model,
      provider: result.provider,
    });
  }
  if (result.status === 'model_error') {
    return jsonResponse({ attemptedModels: result.attemptedModels, error: result.error, model: result.model }, 502);
  }

  return jsonResponse({ attemptedModels: result.attemptedModels, error: result.error }, 502);
};

const getWorkspaceId = (pathWorkspaceId?: string, body?: { workspaceId?: string }) =>
  pathWorkspaceId ?? body?.workspaceId ?? defaultWorkspaceId;

const decisionValues = new Set(['approve', 'reject']);
const ideaCandidateDecisionValues = new Set(['accept', 'reject']);
const targetSystemValues = new Set<ProjectManagementTargetSystem>(['generic', 'plane', 'linear', 'jira', 'feishu']);
const channelDiscussionSensitivityValues = new Set<ChannelDiscussion['sensitivity']>([
  'public',
  'internal',
  'restricted',
  'sensitive',
]);
const channelPinnedItemKindValues = new Set<ChannelPinnedItem['kind']>([
  'message',
  'thread',
  'discussion',
  'decision',
  'idea',
  'package',
  'review',
  'canvas',
]);
const projectManagementStatusCallbackStatuses = new Set<ProjectManagementStatusCallback['status']>([
  'blocked',
  'created',
  'failed',
  'in_progress',
  'launched',
  'measuring',
  'needs_review',
]);
const projectManagementExternalItemStatuses = new Set(['todo', 'in_progress', 'done', 'blocked']);
const workOrderTransitionValues = new Set<ProductionWorkOrderTransition>(['approve', 'start', 'complete']);
const agentRuntimeTaskKindValues = new Set<CognitiveOsAgentRuntimeTaskKind>([
  'daily_summary',
  'discussion_intervention',
  'idea_research',
]);
const channelWorkflowCommandValues = new Set<ChannelWorkflowCommandId>([
  'signal',
  'idea',
  'research',
  'decision',
  'experiment',
]);
const knowledgeIntegrationQueryModeValues = new Set<KnowledgeIntegrationQueryMode>(['ask', 'both', 'search']);
const resourceTableNameValues = new Set<ResourceTableName>(resourceTableNames);

const isActionDecision = (value: unknown): value is 'approve' | 'reject' =>
  typeof value === 'string' && decisionValues.has(value);

const isIdeaCandidateDecision = (value: unknown): value is 'accept' | 'reject' =>
  typeof value === 'string' && ideaCandidateDecisionValues.has(value);

const isProjectManagementTargetSystem = (value: unknown): value is ProjectManagementTargetSystem =>
  typeof value === 'string' && targetSystemValues.has(value as ProjectManagementTargetSystem);

const isKnowledgeIntegrationQueryMode = (value: unknown): value is KnowledgeIntegrationQueryMode =>
  typeof value === 'string' && knowledgeIntegrationQueryModeValues.has(value as KnowledgeIntegrationQueryMode);

const isProductionWorkOrderTransition = (value: unknown): value is ProductionWorkOrderTransition =>
  typeof value === 'string' && workOrderTransitionValues.has(value as ProductionWorkOrderTransition);

const isAgentRuntimeTaskKind = (value: unknown): value is CognitiveOsAgentRuntimeTaskKind =>
  typeof value === 'string' && agentRuntimeTaskKindValues.has(value as CognitiveOsAgentRuntimeTaskKind);

const isChannelWorkflowCommandId = (value: unknown): value is ChannelWorkflowCommandId =>
  typeof value === 'string' && channelWorkflowCommandValues.has(value as ChannelWorkflowCommandId);

const isChannelInvitationDecision = (value: unknown): value is 'accept' | 'reject' | 'revoke' =>
  value === 'accept' || value === 'reject' || value === 'revoke';

const isResourceTableName = (value: string): value is ResourceTableName =>
  resourceTableNameValues.has(value as ResourceTableName);

const isOptionalWorkspaceIdList = (value: unknown): value is string[] | undefined =>
  value === undefined || (Array.isArray(value) && value.every((item) => typeof item === 'string' && item.length > 0));

const isExternalScannerResultPacket = (value: unknown): value is ExternalScannerResultPacket => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const packet = value as Partial<ExternalScannerResultPacket>;

  return (
    typeof packet.externalRunId === 'string' &&
    typeof packet.sourceId === 'string' &&
    typeof packet.channelId === 'string' &&
    typeof packet.fetchedAt === 'string' &&
    typeof packet.idempotencyKey === 'string' &&
    (packet.status === 'succeeded' || packet.status === 'failed') &&
    Array.isArray(packet.signals) &&
    Array.isArray(packet.rawContentRefs)
  );
};

const knowledgePlatformCallbackKinds = new Set<KnowledgePlatformCallback['kind']>([
  'intakeAccepted',
  'intakeRejected',
  'knowledgeUpdated',
  'similarCaseFound',
  'ontologyConflictDetected',
  'ontologyRefUpdated',
  'knowledgeGapConfirmed',
  'patternRecommended',
  'ontologyChangeTaskCreated',
]);

const isKnowledgePlatformCallback = (value: unknown): value is KnowledgePlatformCallback => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const callback = value as Partial<KnowledgePlatformCallback>;

  return (
    typeof callback.id === 'string' &&
    typeof callback.kind === 'string' &&
    knowledgePlatformCallbackKinds.has(callback.kind as KnowledgePlatformCallback['kind']) &&
    typeof callback.summary === 'string' &&
    Array.isArray(callback.ontologyRefs) &&
    callback.ontologyRefs.every((ref) => typeof ref === 'string') &&
    Array.isArray(callback.sourceRefs) &&
    callback.sourceRefs.every((ref) => typeof ref === 'string') &&
    typeof callback.occurredAt === 'string'
  );
};

const readOptionalString = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined);

const isWebhookPriority = (value: unknown): value is 'high' | 'medium' | 'low' =>
  value === 'high' || value === 'medium' || value === 'low';

const isCognitiveOsSensitivity = (
  value: unknown,
): value is NonNullable<KnowledgePlatformCallback['sensitivity']> =>
  value === 'public' || value === 'internal' || value === 'confidential' || value === 'restricted';

const normalizeOntologyChangeProposedChanges = (value: unknown): KnowledgePlatformCallback['proposedChanges'] => {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const changes = value.flatMap((item) => {
    if (!isRecord(item)) {
      return [];
    }

    const operation = readOptionalString(item.operation);
    const conceptTitle = readOptionalString(item.conceptTitle);
    const rationale = readOptionalString(item.rationale);
    if (
      !operation ||
      !conceptTitle ||
      !rationale ||
      !['create_concept', 'update_concept', 'merge_concepts', 'deprecate_concept'].includes(operation)
    ) {
      return [];
    }

    return [{
      operation: operation as NonNullable<KnowledgePlatformCallback['proposedChanges']>[number]['operation'],
      ...(readOptionalString(item.conceptId) ? { conceptId: readOptionalString(item.conceptId) } : {}),
      conceptTitle,
      rationale,
    }] satisfies NonNullable<KnowledgePlatformCallback['proposedChanges']>;
  });

  return changes.length > 0 ? changes : undefined;
};

const normalizeKnowledgePlatformCallbackBody = ({
  defaultOccurredAt,
  input,
  workspaceId,
}: {
  defaultOccurredAt: string;
  input: unknown;
  workspaceId: string;
}): KnowledgePlatformCallback | undefined => {
  if (!isRecord(input)) {
    return undefined;
  }

  if (isKnowledgePlatformCallback(input.callback)) {
    return input.callback;
  }

  if (input.event !== 'ontologyChangeTaskCreated' || !isRecord(input.data)) {
    return undefined;
  }

  const data = input.data;
  const taskId = readOptionalString(data.taskId) ?? readOptionalString(input.id);
  const title = readOptionalString(data.title);
  const description = readOptionalString(data.description);
  const summary = title ?? description;
  const channelId = readOptionalString(data.channelId) ?? readOptionalString(input.channelId);

  if (!taskId || !summary) {
    return undefined;
  }

  return {
    schemaVersion: 'knowledge-platform.callback.v2',
    id: readOptionalString(input.id) ?? `callback-${taskId}`,
    kind: 'ontologyChangeTaskCreated',
    tenantId: readOptionalString(input.tenantId),
    workspaceId,
    ...(channelId ? { channelId } : {}),
    linkedKnowledgeIds: toSignalHubStringArray(data.linkedKnowledgeIds),
    taskId,
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    summary,
    ontologyRefs: toSignalHubStringArray(data.ontologyRefs),
    sourceRefs: toSignalHubStringArray(data.sourceRefs),
    ...(readOptionalString(data.certaintyBasis) ? { certaintyBasis: readOptionalString(data.certaintyBasis) } : {}),
    ...(isWebhookPriority(data.priority) ? { priority: data.priority } : {}),
    ...(readOptionalString(data.reviewUrl) ? { reviewUrl: readOptionalString(data.reviewUrl) } : {}),
    ...(readOptionalString(data.expiresAt) ? { expiresAt: readOptionalString(data.expiresAt) } : {}),
    ...(normalizeOntologyChangeProposedChanges(data.proposedChanges)
      ? { proposedChanges: normalizeOntologyChangeProposedChanges(data.proposedChanges) }
      : {}),
    ...(readOptionalString(data.permissionScope)
      ? { permissionScope: readOptionalString(data.permissionScope) }
      : channelId
        ? { permissionScope: `channel:${channelId}` }
        : {}),
    ...(isCognitiveOsSensitivity(data.sensitivity) ? { sensitivity: data.sensitivity } : {}),
    occurredAt: readOptionalString(data.occurredAt) ?? readOptionalString(input.timestamp) ?? defaultOccurredAt,
  };
};

const resolveWebhookEnvelope = (request: Request, value: unknown) => {
  const record = isRecord(value) ? value : {};
  const payload = isRecord(record.payload) ? record.payload : record;
  const headerWorkspaceId = readOptionalString(request.headers.get('x-cognitive-os-workspace-id'));
  const headerChannelId = readOptionalString(request.headers.get('x-cognitive-os-channel-id'));

  return {
    body: record,
    channelId: readOptionalString(record.channelId) ?? headerChannelId ?? readOptionalString(payload.channelId),
    payload,
    workspaceId: readOptionalString(record.workspaceId) ?? headerWorkspaceId ?? readOptionalString(payload.workspaceId),
  };
};

const findAgentRuntimeRunByExecutionId = (runs: AgentRuntimeRun[], executionId: string) =>
  runs.find((run) => run.inputRefs.includes(`agenthub-execution:${executionId}`));

const resolveChannelWebhookActor = ({
  agentId,
  fallbackName,
  fallbackRole,
  channelId,
  snapshot,
}: {
  agentId?: string;
  fallbackName: string;
  fallbackRole: string;
  channelId: string;
  snapshot: CognitiveOsSnapshot;
}): ChannelMember => {
  const normalizedAgentId = agentId?.trim();
  const matchedMember = snapshot.channelMembers.find(
    (member) =>
      member.channelId === channelId &&
      member.kind === 'ai' &&
      (!normalizedAgentId ||
        member.id === normalizedAgentId ||
        member.name === normalizedAgentId ||
        member.role === normalizedAgentId),
  );

  if (matchedMember) {
    return matchedMember;
  }

  const firstAiMember = snapshot.channelMembers.find(
    (member) => member.channelId === channelId && member.kind === 'ai',
  );
  if (firstAiMember) {
    return firstAiMember;
  }

  return {
    id: normalizedAgentId ?? `system-${channelId}-${compactSignalHubContractId(fallbackName)}`,
    channelId,
    kind: 'ai',
    name: fallbackName,
    presence: 'online',
    role: fallbackRole,
  };
};

const toAgentHubRunStatus = (status: AgentHubExecutionStatusChangedEvent['data']['status']): AgentRuntimeRun['status'] => {
  if (status === 'completed') {
    return 'succeeded';
  }

  if (status === 'paused_for_human') {
    return 'blocked';
  }

  return 'failed';
};

const buildAgentHubExecutionWorkflowActions = (
  event: AgentHubExecutionStatusChangedEvent,
): ChannelWorkflowStepButton[] | undefined => {
  if (event.data.status !== 'paused_for_human') {
    return undefined;
  }

  return [
    {
      description: 'AgentHub 执行已暂停，需要在 AgentHub 或对应治理流中完成人工确认。',
      kind: 'human_input',
      label: '人工确认',
      statusLabel: '等待人工确认',
      value: event.data.executionId,
      variant: 'primary',
    },
  ];
};

const isAgentHubReplyActionKind = (value: unknown): value is NonNullable<ChannelWorkflowStepButton['kind']> =>
  value === 'workflow_action' || value === 'external_link' || value === 'human_input';

const isAgentHubReplyActionVariant = (value: unknown): value is NonNullable<ChannelWorkflowStepButton['variant']> =>
  value === 'primary' || value === 'secondary' || value === 'danger';

const buildAgentHubReplyWorkflowActions = (
  event: AgentHubExecutionRepliedEvent,
): ChannelWorkflowStepButton[] | undefined => {
  const actions = (event.data.actions ?? [])
    .map((action) => {
      const label = readOptionalString(action.label);
      const value = readOptionalString(action.value);
      if (!label || !value) {
        return undefined;
      }

      return {
        ...(readOptionalString(action.description) ? { description: readOptionalString(action.description) } : {}),
        ...(readOptionalString(action.href) ? { href: readOptionalString(action.href) } : {}),
        ...(isAgentHubReplyActionKind(action.kind) ? { kind: action.kind } : {}),
        label,
        ...(readOptionalString(action.statusLabel) ? { statusLabel: readOptionalString(action.statusLabel) } : {}),
        value,
        ...(isAgentHubReplyActionVariant(action.variant) ? { variant: action.variant } : {}),
      };
    })
    .filter((action): action is ChannelWorkflowStepButton => Boolean(action));

  return actions.length > 0 ? actions : undefined;
};

const getAgentHubReplyCitationSourceRefs = (event: AgentHubExecutionRepliedEvent) =>
  uniqueStrings(
    (event.data.citations ?? []).flatMap((citation) => [
      readOptionalString(citation.sourceRef) ?? '',
      readOptionalString(citation.url) ?? '',
    ]),
  );

const agentHubMessageTriggerChannelId = 'channel-sales';
const agentHubMessageTriggerAgentId = 'agenthub-agent-default-channel-sales';
const agentHubExecutionContextRefPrefix = 'agenthub-execution:';
const agentHubExecutionSourceRefPrefix = 'agenthub:execution:';
const signalHubAgentMessageShortcutDefaultPrompt = '请基于这条消息给出分析和下一步建议。';

const resolveSignalHubAgentTriggerAgentId = (snapshot: CognitiveOsSnapshot, channelId: string) =>
  selectChannelContractAgent(snapshot, channelId)?.id ?? agentHubMessageTriggerAgentId;

const buildSignalHubAgentMessageShortcutSourceId = ({
  actorId,
  message,
  selectedMessageId,
}: {
  actorId: string;
  message: string;
  selectedMessageId: string;
}) => {
  const promptDigest = createHash('sha256').update(`${selectedMessageId}.${actorId}.${message}`).digest('hex').slice(0, 16);

  return `message-shortcut:${selectedMessageId}:${actorId}:${promptDigest}`;
};

const parseSignalHubAgentMessageTrigger = (channelId: string, content: string) => {
  if (channelId !== agentHubMessageTriggerChannelId) {
    return undefined;
  }

  const text = readOptionalString(content);
  if (!text) {
    return undefined;
  }

  const slashCommand = text.match(/^\/agent(?:\s+(.+))?$/i);
  if (slashCommand) {
    const message = readOptionalString(slashCommand[1]);

    return message
      ? {
          message,
          source: 'signalhub.slash_command' as const,
        }
      : undefined;
  }

  const appMention = text.match(/^@Agent(?:\s+(.+))?$/i);
  if (appMention) {
    const message = readOptionalString(appMention[1]);

    return message
      ? {
          message,
          source: 'signalhub.app_mention' as const,
        }
      : undefined;
  }

  return undefined;
};

const buildSignalHubAgentMessageShortcutTrigger = ({
  actorId,
  agentId,
  channelId,
  prompt,
  selectedMessage,
  workspaceId,
}: {
  actorId: string;
  agentId: string;
  channelId: string;
  prompt?: string;
  selectedMessage: ChannelMessage;
  workspaceId: string;
}): ExternalWebhookExecutionTrigger | undefined => {
  if (channelId !== agentHubMessageTriggerChannelId) {
    return undefined;
  }

  const message = readOptionalString(prompt) ?? signalHubAgentMessageShortcutDefaultPrompt;
  const attachmentIds = (selectedMessage.attachments ?? []).map((attachment) => attachment.id);
  const sourceId = buildSignalHubAgentMessageShortcutSourceId({
    actorId,
    message,
    selectedMessageId: selectedMessage.id,
  });

  return {
    agentId,
    attachments: (selectedMessage.attachments ?? []).map((attachment) => ({
      name: attachment.name,
      ...(attachment.url ? { url: attachment.url } : {}),
    })),
    certaintyLevel: 'medium',
    channelId,
    injectedContext: [
      {
        content: selectedMessage.content,
        id: `ctx-message-${compactSignalHubContractId(selectedMessage.id)}`,
        metadata: {
          attachmentIds,
          authorId: selectedMessage.authorId,
          authorKind: selectedMessage.authorKind,
          authorName: selectedMessage.authorName,
          channelId,
          createdAt: selectedMessage.createdAt,
          messageId: selectedMessage.id,
        },
        source: 'signalhub_assets',
        sourceId: `channel-message:${selectedMessage.id}`,
        sourceRef: `channel-message:${selectedMessage.id}`,
        text: selectedMessage.content,
        title: 'Selected channel message',
        type: 'message',
      },
    ],
    message,
    requesterId: actorId,
    scopeContext: {
      channelId,
      rootMessageId: selectedMessage.replyToMessageId ?? selectedMessage.id,
      selectedMessageId: selectedMessage.id,
      source: 'signalhub.message_shortcut',
      workspaceId,
    },
    sourceEvent: {
      sourceId,
      sourceSystem: 'signalhub',
      summary: message,
      type: 'conversation_insight',
    },
    sourceRefs: uniqueStrings([`channel:${channelId}`, `channel-member:${actorId}`, `channel-message:${selectedMessage.id}`]),
    workspaceId,
  };
};

const readAgentHubExecutionIdFromMessage = (message?: ChannelMessage) => {
  const executionRef = message?.sourceRefs?.find((sourceRef) => sourceRef.startsWith(agentHubExecutionSourceRefPrefix));

  return executionRef ? executionRef.slice(agentHubExecutionSourceRefPrefix.length).trim() : undefined;
};

const buildSignalHubAgentFollowUpTrigger = ({
  channelId,
  message,
  replyToMessage,
  workspaceId,
}: {
  channelId: string;
  message: ChannelMessage;
  replyToMessage?: ChannelMessage;
  workspaceId: string;
}) => {
  if (channelId !== agentHubMessageTriggerChannelId) {
    return undefined;
  }

  const previousExecutionId = readAgentHubExecutionIdFromMessage(replyToMessage);
  const followUpMessage = readOptionalString(message.content);
  if (!previousExecutionId || !followUpMessage || !replyToMessage) {
    return undefined;
  }

  const rootMessageId = readOptionalString(replyToMessage.replyToMessageId) ?? replyToMessage.id;

  return {
    injectedContext: [
      {
        content: replyToMessage.content,
        id: `ctx-prev-execution-${compactSignalHubContractId(previousExecutionId)}`,
        metadata: {
          channelId,
          messageId: replyToMessage.id,
          rootMessageId,
        },
        source: 'signalhub_assets' as const,
        sourceId: `${agentHubExecutionContextRefPrefix}${previousExecutionId}`,
        sourceRef: `${agentHubExecutionContextRefPrefix}${previousExecutionId}`,
        text: replyToMessage.content,
        title: 'Previous AgentHub reply',
        type: 'agent_execution',
      },
    ],
    message: followUpMessage,
    parentMessageId: replyToMessage.id,
    previousExecutionId,
    rootMessageId,
    source: 'signalhub.thread_followup' as const,
    workspaceId,
  };
};

const isAgentHubWebhookEvent = (value: unknown): value is AgentHubWebhookEvent => {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.event !== 'string') {
    return false;
  }

  if (value.event === 'execution.status_changed') {
    return (
      isRecord(value.data) &&
      typeof value.data.executionId === 'string' &&
      typeof value.data.agentId === 'string' &&
      typeof value.data.orgId === 'string' &&
      (value.data.channelId === null || typeof value.data.channelId === 'string') &&
      (value.data.status === 'completed' || value.data.status === 'failed' || value.data.status === 'paused_for_human')
    );
  }

  if (value.event === 'execution.replied') {
    return (
      isRecord(value.data) &&
      typeof value.data.executionId === 'string' &&
      typeof value.data.agentId === 'string' &&
      typeof value.data.orgId === 'string' &&
      typeof value.data.channelId === 'string' &&
      typeof value.data.text === 'string' &&
      (value.data.status === undefined ||
        value.data.status === 'completed' ||
        value.data.status === 'failed' ||
        value.data.status === 'paused_for_human') &&
      (value.data.citations === undefined ||
        (Array.isArray(value.data.citations) &&
          value.data.citations.every((citation) => isRecord(citation) && typeof citation.title === 'string'))) &&
      (value.data.actions === undefined ||
        (Array.isArray(value.data.actions) &&
          value.data.actions.every(
            (action) => isRecord(action) && typeof action.label === 'string' && typeof action.value === 'string',
          )))
    );
  }

  if (value.event === 'evolution.signal') {
    return isRecord(value.data) && typeof value.data.orgId === 'string' && typeof value.data.period === 'string';
  }

  return false;
};

const isProjectManagementStatusCallback = (value: unknown): value is ProjectManagementStatusCallback => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const callback = value as Partial<ProjectManagementStatusCallback>;

  return (
    typeof callback.id === 'string' &&
    isProjectManagementTargetSystem(callback.targetSystem) &&
    typeof callback.projectPackageId === 'string' &&
    typeof callback.status === 'string' &&
    projectManagementStatusCallbackStatuses.has(callback.status as ProjectManagementStatusCallback['status']) &&
    typeof callback.occurredAt === 'string' &&
    (callback.externalItemStatuses === undefined ||
      (Array.isArray(callback.externalItemStatuses) &&
        callback.externalItemStatuses.every(
          (item) =>
            item &&
            typeof item === 'object' &&
            typeof item.externalKey === 'string' &&
            typeof item.status === 'string' &&
            projectManagementExternalItemStatuses.has(item.status),
        ))) &&
    (callback.externalDocumentIds === undefined ||
      (Array.isArray(callback.externalDocumentIds) &&
        callback.externalDocumentIds.every(
          (item) =>
            item &&
            typeof item === 'object' &&
            typeof item.externalKey === 'string' &&
            typeof item.externalId === 'string',
        )))
  );
};

const isValidationExperimentCard = (value: unknown): value is ExperimentCard => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const card = value as Partial<ExperimentCard>;

  return (
    typeof card.id === 'string' &&
    typeof card.dossierId === 'string' &&
    typeof card.title === 'string' &&
    typeof card.method === 'string' &&
    typeof card.successMetric === 'string' &&
    typeof card.status === 'string' &&
    (card.hypothesisId === undefined || typeof card.hypothesisId === 'string')
  );
};

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const normalizeSchedulerHolidayCalendarDates = (value: unknown): Record<string, string[]> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value).flatMap(([sourceRef, dates]) => {
      const normalizedSourceRef = sourceRef.trim();

      if (!normalizedSourceRef || !Array.isArray(dates)) {
        return [];
      }

      const normalizedDates = uniqueStrings(
        dates.flatMap((item) => {
          if (typeof item !== 'string') {
            return [];
          }

          const date = new Date(item.trim());

          return Number.isNaN(date.getTime()) ? [] : [date.toISOString().slice(0, 10)];
        }),
      );

      return normalizedDates.length > 0 ? [[normalizedSourceRef, normalizedDates]] : [];
    }),
  );
};

const channelListItemStatuses: ChannelListItem['status'][] = ['open', 'in_progress', 'done', 'archived'];

const isChannelListItemStatus = (value: unknown): value is ChannelListItem['status'] =>
  typeof value === 'string' && channelListItemStatuses.includes(value as ChannelListItem['status']);

const toChannelListItemFieldValuePatch = (value: unknown): ChannelListItem['fieldValues'] => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value).filter(
      ([fieldId, fieldValue]) =>
        fieldId.trim().length > 0 &&
        (typeof fieldValue === 'string' ||
          typeof fieldValue === 'number' ||
          typeof fieldValue === 'boolean' ||
          fieldValue === null),
    ),
  ) as ChannelListItem['fieldValues'];
};

const isResearchPlaybookTask = (value: unknown): value is ResearchPlaybookTask => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const task = value as Partial<ResearchPlaybookTask>;

  return (
    typeof task.id === 'string' &&
    typeof task.playbookId === 'string' &&
    typeof task.skillId === 'string' &&
    typeof task.skillName === 'string' &&
    typeof task.title === 'string' &&
    typeof task.summary === 'string' &&
    typeof task.ownerRole === 'string' &&
    typeof task.priority === 'string' &&
    typeof task.riskLevel === 'string' &&
    Array.isArray(task.sourceRoutes) &&
    Array.isArray(task.inputRefs) &&
    Array.isArray(task.outputRefs) &&
    Array.isArray(task.acceptanceCriteria) &&
    typeof task.requiresHumanApproval === 'boolean'
  );
};

const isAgentRuntimeResearchArtifact = (value: unknown): value is AgentRuntimeResearchArtifact => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const artifact = value as Partial<AgentRuntimeResearchArtifact>;

  return (
    typeof artifact.id === 'string' &&
    typeof artifact.title === 'string' &&
    typeof artifact.summary === 'string' &&
    typeof artifact.confidence === 'number' &&
    (artifact.taskId === undefined || typeof artifact.taskId === 'string') &&
    (artifact.playbookId === undefined || typeof artifact.playbookId === 'string') &&
    (artifact.skillId === undefined || typeof artifact.skillId === 'string') &&
    isStringArray(artifact.findings) &&
    isStringArray(artifact.evidenceRefs) &&
    isStringArray(artifact.riskSignals) &&
    isStringArray(artifact.nextActions)
  );
};

const pushAuditEvent = (auditEvents: AuditEvent[], event: AuditEvent) =>
  [event, ...auditEvents.filter((item) => item.id !== event.id)].slice(0, 50);

const uniqueStrings = (values: string[]) => [...new Set(values.filter((value) => value.trim().length > 0))];

const allowedChannelNotificationLevels = new Set<ChannelNotificationLevel>([
  'all',
  'mentions',
  'digest',
  'mute',
]);

const normalizeChannelNotificationKeywords = (values: string[]) =>
  uniqueStrings(values.map((value) => value.trim()).filter(Boolean)).slice(0, 20);

type WorkflowOutputRoute = NonNullable<ChannelWorkflowStepDetail['config']['routes']>[number];

interface WorkflowRouteSelection {
  route: WorkflowOutputRoute;
  step: ChannelWorkflowStepDetail;
}

interface WorkflowExternalReceipt {
  id: string;
  agentRunId?: string;
  idempotencyKey: string;
  operation: string;
  payloadRef: string;
  routeId: string;
  sourceRefs: string[];
  status: 'queued';
  submittedAt: string;
  targetSystem: WorkflowOutboxTargetSystem;
  workflowRunId: string;
}

const workflowLocalRouteTargets = new Set<WorkflowOutputRoute['target']>([
  'message',
  'canvas',
  'list_item',
  'opportunity_draft',
]);

const workflowExternalRouteTargets = new Set<WorkflowOutputRoute['target']>([
  'action_request',
  'agent_management_submission',
]);

const isWorkflowLocalRouteTarget = (target: WorkflowOutputRoute['target']) => workflowLocalRouteTargets.has(target);

const isWorkflowExternalRouteTarget = (target: WorkflowOutputRoute['target']) => workflowExternalRouteTargets.has(target);

const normalizeWorkflowExternalTargetSystem = (
  route: WorkflowOutputRoute,
  externalActionStep?: ChannelWorkflowStepDetail,
): WorkflowOutboxTargetSystem => {
  const targetRef = route.targetRef?.trim().toLowerCase();
  const configuredTarget = externalActionStep?.config.externalAction?.targetSystem.trim().toLowerCase();
  const target = configuredTarget || targetRef;

  if (route.target === 'agent_management_submission' || target === 'agent-management' || target === 'agent_management') {
    return 'agent-management';
  }

  if (target === 'deliveryhub' || target === 'delivery-hub') {
    return 'deliveryhub';
  }

  if (target === 'connector' || target === 'project-management-system') {
    return 'connector';
  }

  if (target === 'external-action') {
    return 'external-action';
  }

  return 'ontocore';
};

const normalizeWorkflowExternalStepTargetSystem = (step: ChannelWorkflowStepDetail): WorkflowOutboxTargetSystem => {
  const target = step.config.externalAction?.targetSystem.trim().toLowerCase();

  if (target === 'agent-management' || target === 'agent_management') {
    return 'agent-management';
  }

  if (target === 'deliveryhub' || target === 'delivery-hub') {
    return 'deliveryhub';
  }

  if (target === 'connector' || target === 'project-management-system') {
    return 'connector';
  }

  if (target === 'external-action') {
    return 'external-action';
  }

  return 'ontocore';
};

const getStandaloneConnectorWorkflowSteps = (draft: CognitiveOsSnapshot['channelWorkflowDrafts'][number]) =>
  (draft.stepDetails ?? []).filter(
    (step) =>
      step.type === 'external_action_request' &&
      step.config.externalAction &&
      normalizeWorkflowExternalStepTargetSystem(step) === 'connector' &&
      !(step.config.routes ?? []).some((route) => isWorkflowExternalRouteTarget(route.target)),
  );

const workflowStepMatchesLabel = (stepLabel: string, resultLabel: string) =>
  resultLabel === stepLabel || resultLabel.startsWith(`${stepLabel}：`);

const createWorkflowExternalStepOutboxItems = ({
  channelId,
  draft,
  now,
  run,
}: {
  channelId: string;
  draft: CognitiveOsSnapshot['channelWorkflowDrafts'][number];
  now: string;
  run: CognitiveOsSnapshot['channelWorkflowRuns'][number];
}): WorkflowOutboxItem[] =>
  getStandaloneConnectorWorkflowSteps(draft).map((step) => {
    const externalAction = step.config.externalAction;
    const targetSystem = normalizeWorkflowExternalStepTargetSystem(step);
    const sourceRefs = uniqueStrings([
      `channel:${channelId}`,
      `channel-workflow-draft:${draft.id}`,
      `channel-workflow-run:${run.id}`,
      `channel-workflow-step:${step.id}`,
      ...(step.config.sourceRefs ?? []),
    ]);

    return {
      id: `workflow-external-step-${compactResourceBatchId(run.id)}-${compactResourceBatchId(step.id)}-${compactResourceBatchId(now)}`,
      attempts: 0,
      createdAt: now,
      idempotencyKey: `channel-workflow-external-step:${run.id}:${step.id}`,
      kind: 'external_action',
      maxAttempts: 3,
      payload: {
        channelId,
        operation: externalAction?.operation ?? 'run_connector_step',
        payloadSchemaRef: externalAction?.payloadSchemaRef,
        receiptSchemaRef: externalAction?.receiptSchemaRef,
        sourceRefs,
        workflowDraftId: draft.id,
        workflowRunId: run.id,
        workflowStepId: step.id,
        workflowStepLabel: step.label,
      },
      sourceId: run.id,
      sourceType: 'ChannelWorkflowRun',
      status: 'queued',
      summary: `Workflow Builder 连接器步骤等待 ${targetSystem} 回执：${step.label}。`,
      targetSystem,
      updatedAt: now,
    };
  });

const applyWorkflowExternalStepWaitingState = ({
  draft,
  run,
}: {
  draft: CognitiveOsSnapshot['channelWorkflowDrafts'][number];
  run: CognitiveOsSnapshot['channelWorkflowRuns'][number];
}): CognitiveOsSnapshot['channelWorkflowRuns'][number] => {
  const externalSteps = getStandaloneConnectorWorkflowSteps(draft);

  if (externalSteps.length === 0) {
    return run;
  }

  const externalStepIndexes = run.stepResults.flatMap((stepResult, index) =>
    externalSteps.some((step) => workflowStepMatchesLabel(step.label, stepResult.step)) ? [index] : [],
  );
  const firstExternalStepIndex = Math.min(...externalStepIndexes);

  return {
    ...run,
    completedAt: undefined,
    failureReason: undefined,
    retryAvailable: false,
    status: 'in_progress',
    stepResults: run.stepResults.map((stepResult, index) => {
      if (externalSteps.some((step) => workflowStepMatchesLabel(step.label, stepResult.step))) {
        return {
          status: 'waiting_external_receipt' as const,
          step: stepResult.step,
        };
      }

      if (Number.isFinite(firstExternalStepIndex) && index > firstExternalStepIndex && stepResult.status === 'complete') {
        return {
          status: 'in_progress' as const,
          step: stepResult.step,
        };
      }

      return stepResult;
    }),
  };
};

const findChannelWorkflowRunMessages = ({
  messages,
  runs,
}: {
  messages: CognitiveOsSnapshot['channelMessages'];
  runs: CognitiveOsSnapshot['channelWorkflowRuns'];
}) => {
  const runRefs = new Set(runs.map((run) => `channel-workflow-run:${run.id}`));

  return messages.filter((message) => (message.sourceRefs ?? []).some((sourceRef) => runRefs.has(sourceRef)));
};

const workflowGenerationRefPrefix = 'workflow-generation:';

const getWorkflowDraftGenerationSourceRefs = (draft: CognitiveOsSnapshot['channelWorkflowDrafts'][number]) =>
  uniqueStrings([
    ...draft.sourceRefs,
    ...(draft.stepDetails ?? []).flatMap((step) => step.config.sourceRefs ?? []),
  ]);

const getWorkflowDraftGenerationModelRunId = (draft: CognitiveOsSnapshot['channelWorkflowDrafts'][number]) =>
  getWorkflowDraftGenerationSourceRefs(draft)
    .find((sourceRef) => sourceRef.startsWith(workflowGenerationRefPrefix))
    ?.slice(workflowGenerationRefPrefix.length);

const validateGeneratedWorkflowDraftForExecution = (
  draft: CognitiveOsSnapshot['channelWorkflowDrafts'][number],
) => {
  const modelRunId = getWorkflowDraftGenerationModelRunId(draft);

  if (!modelRunId) {
    return [];
  }

  return validateGeneratedWorkflowCandidate({
    id: draft.id,
    modelRunId,
    prompt: draft.title,
    ...(draft.schedule ? { schedule: draft.schedule } : {}),
    sourceRefs: getWorkflowDraftGenerationSourceRefs(draft),
    stepDetails: draft.stepDetails,
    steps: draft.steps,
    title: draft.title,
    trigger: draft.trigger,
  });
};

const generatedWorkflowValidationFailureReason = (
  validationIssues: ReturnType<typeof validateGeneratedWorkflowCandidate>,
) => `Generated workflow draft has validation errors: ${validationIssues.map((issue) => issue.code).join(', ')}`;

interface ChannelWorkflowEventRunnerRequest {
  actorId?: string;
  actorName?: string;
  channelId?: string;
  draftIds?: string[];
  eventId: string;
  eventSourceRefs?: string[];
  inputVariables?: Record<string, unknown>;
  matchTriggers?: string[];
  now: () => string;
  snapshot: CognitiveOsSnapshot;
  store: WorkspaceStore;
  trigger: string;
  workspaceId: string;
}

interface ChannelWorkflowEventRunnerResult {
  auditEvent: AuditEvent;
  createdMessages: CognitiveOsSnapshot['channelMessages'];
  externalReceipts: WorkflowOutboxItem[];
  idempotentReplay?: boolean;
  runs: CognitiveOsSnapshot['channelWorkflowRuns'];
  snapshot: CognitiveOsSnapshot;
}

const runChannelWorkflowEventTriggers = async ({
  actorId: providedActorId,
  actorName,
  channelId,
  draftIds,
  eventId,
  eventSourceRefs = [],
  inputVariables,
  matchTriggers,
  now,
  snapshot,
  store,
  trigger,
  workspaceId,
}: ChannelWorkflowEventRunnerRequest): Promise<ChannelWorkflowEventRunnerResult> => {
  const eventTime = now();
  const actorId = providedActorId?.trim() || 'workflow-event-runner';
  const normalizedEventSourceRefs = uniqueStrings(eventSourceRefs.map((sourceRef) => sourceRef.trim()));
  const draftIdSet = draftIds ? new Set(draftIds) : undefined;
  const triggerSet = new Set(uniqueStrings([trigger, ...(matchTriggers ?? [])]));
  const triggeredDrafts = snapshot.channelWorkflowDrafts.filter(
    (draft) =>
      isChannelWorkflowDraftRunnable(draft) &&
      triggerSet.has(draft.trigger) &&
      draft.trigger !== '按时间表' &&
      (!draftIdSet || draftIdSet.has(draft.id)) &&
      channelWorkflowDraftCanObserveChannel(draft, channelId),
  );
  const eventRefForDraft = (draftId: string) => `channel-workflow-event:${draftId}:${eventId}`;
  const existingRuns = triggeredDrafts.flatMap((draft) =>
    snapshot.channelWorkflowRuns.filter((run) => run.sourceRefs.includes(eventRefForDraft(draft.id))),
  );
  const pendingDrafts = triggeredDrafts.filter(
    (draft) => !existingRuns.some((run) => run.sourceRefs.includes(eventRefForDraft(draft.id))),
  );
  const auditEventId = `audit-channel-workflow-event-batch-${compactResourceBatchId(workspaceId)}-${compactResourceBatchId(trigger)}-${compactResourceBatchId(eventId)}`;
  const existingAuditEvent = snapshot.auditEvents.find((event) => event.id === auditEventId);

  if (pendingDrafts.length === 0 && existingAuditEvent) {
    const existingCreatedMessages = findChannelWorkflowRunMessages({
      messages: snapshot.channelMessages,
      runs: existingRuns,
    });
    const existingExternalReceipts = snapshot.workflowOutboxItems.filter((item) =>
      existingRuns.some((run) => item.sourceId === run.id),
    );

    return {
      auditEvent: existingAuditEvent,
      createdMessages: existingCreatedMessages,
      externalReceipts: existingExternalReceipts,
      idempotentReplay: true,
      runs: existingRuns,
      snapshot,
    };
  }

  const createdRuns: CognitiveOsSnapshot['channelWorkflowRuns'] = [];
  const createdMessages: CognitiveOsSnapshot['channelMessages'] = [];
  const createdMessageAuditEvents: AuditEvent[] = [];
  const externalReceipts: WorkflowOutboxItem[] = [];
  const runAuditEvents: AuditEvent[] = [];

  for (const draft of pendingDrafts) {
    const channel = snapshot.channels.find((candidate) => candidate.id === draft.channelId);

    if (!channel) {
      continue;
    }

    const eventActor: ChannelMember =
      snapshot.channelMembers.find((member) => member.id === actorId && member.channelId === draft.channelId) ?? {
        id: actorId,
        channelId: draft.channelId,
        isAdmin: true,
        kind: 'human',
        name: actorName?.trim() || 'Workflow Event Runner',
        presence: 'online',
        role: 'workflow_event_runner',
      };
    const { auditEvent, run } = buildChannelWorkflowRunRecord({
      actor: eventActor,
      draft,
      existingRuns: [...snapshot.channelWorkflowRuns, ...createdRuns],
      inputVariables,
      now: eventTime,
      status: 'complete',
    });
    const eventRun = {
      ...run,
      sourceRefs: uniqueStrings([
        ...run.sourceRefs,
        eventRefForDraft(draft.id),
        `channel-workflow-event-trigger:${trigger}`,
        ...normalizedEventSourceRefs,
      ]),
    };
    const runExternalReceipts = createWorkflowExternalStepOutboxItems({
      channelId: draft.channelId,
      draft,
      now: eventTime,
      run: eventRun,
    });
    const workflowRun =
      runExternalReceipts.length > 0
        ? applyWorkflowExternalStepWaitingState({
            draft,
            run: eventRun,
          })
        : eventRun;
    const sendMessageEffects =
      workflowRun.status === 'complete'
        ? buildChannelWorkflowSendMessageEffects({
            actor: eventActor,
            channel,
            draft,
            run: workflowRun,
          })
        : [];
    const createdMessageResults = sendMessageEffects.map((effect) =>
      createBackendChannelMessage({
        actor: eventActor,
        channel,
        content: effect.content,
        kind: 'message',
        messageId: `message-${channel.id}-${eventActor.id}-workflow-${workflowRun.id}-${effect.stepId}`,
        now: eventTime,
        sourceRefs: effect.sourceRefs,
        workflowActions: effect.workflowActions,
      }),
    );
    const runCreatedMessages = createdMessageResults.map((result) => result.message);
    const runCreatedMessageAuditEvents = createdMessageResults.map((result) => result.auditEvent);
    const runAuditEvent =
      runCreatedMessages.length > 0 || runExternalReceipts.length > 0
        ? {
            ...auditEvent,
            metadata: {
              ...auditEvent.metadata,
              ...(runExternalReceipts.length > 0
                ? {
                    externalReceiptIds: runExternalReceipts.map((receipt) => receipt.id),
                    status: workflowRun.status,
                    targetSystems: uniqueStrings(runExternalReceipts.map((receipt) => receipt.targetSystem)),
                  }
                : {}),
              generatedMessageIds: runCreatedMessages.map((message) => message.id),
              sourceRefs: uniqueStrings([
                ...(isStringArray(auditEvent.metadata?.sourceRefs) ? auditEvent.metadata.sourceRefs : []),
                ...sendMessageEffects.flatMap((effect) => effect.sourceRefs),
                ...runExternalReceipts.flatMap((receipt) =>
                  isStringArray(receipt.payload.sourceRefs) ? receipt.payload.sourceRefs : [],
                ),
              ]),
              stepTypes: uniqueStrings([
                ...(isStringArray(auditEvent.metadata?.stepTypes) ? auditEvent.metadata.stepTypes : []),
                ...(runCreatedMessages.length > 0 ? ['send_message'] : []),
                ...(runExternalReceipts.length > 0 ? ['external_action_request'] : []),
              ]),
            },
          }
        : auditEvent;

    createdRuns.push(workflowRun);
    createdMessages.push(...runCreatedMessages);
    createdMessageAuditEvents.push(...runCreatedMessageAuditEvents);
    externalReceipts.push(...runExternalReceipts);
    runAuditEvents.push({
      ...runAuditEvent,
      metadata: {
        ...runAuditEvent.metadata,
        eventId,
        eventRef: eventRefForDraft(draft.id),
        eventSourceRefs: normalizedEventSourceRefs,
        sourceRefs: uniqueStrings([
          ...(isStringArray(runAuditEvent.metadata?.sourceRefs) ? runAuditEvent.metadata.sourceRefs : []),
          ...workflowRun.sourceRefs,
        ]),
        trigger,
        triggeredBy: actorId,
      },
    });
  }

  const allRuns = [...createdRuns, ...existingRuns];
  const existingCreatedMessages = findChannelWorkflowRunMessages({
    messages: snapshot.channelMessages,
    runs: existingRuns,
  });
  const existingExternalReceipts = snapshot.workflowOutboxItems.filter((item) =>
    existingRuns.some((run) => item.sourceId === run.id),
  );
  const allCreatedMessages = [...createdMessages, ...existingCreatedMessages];
  const allExternalReceipts = [...externalReceipts, ...existingExternalReceipts];
  const batchAuditEvent: AuditEvent = {
    id: auditEventId,
    action: 'channel_workflow.event_batch_recorded',
    actor: actorName?.trim() || actorId,
    createdAt: eventTime,
    metadata: {
      eventId,
      eventRunIds: allRuns.map((run) => run.id),
      eventSourceRefs: normalizedEventSourceRefs,
      generatedMessageIds: allCreatedMessages.map((message) => message.id),
      sourceRefs: uniqueStrings([
        `workspace:${workspaceId}`,
        `channel-workflow-event-trigger:${trigger}`,
        ...normalizedEventSourceRefs,
        ...triggeredDrafts.map((draft) => `channel-workflow-draft:${draft.id}`),
        ...triggeredDrafts.map((draft) => eventRefForDraft(draft.id)),
        ...allRuns.map((run) => `channel-workflow-run:${run.id}`),
      ]),
      trigger,
      triggeredBy: actorId,
      triggeredDraftIds: triggeredDrafts.map((draft) => draft.id),
    },
    summary: `Workflow Event Runner recorded ${createdRuns.length} ${trigger} workflow run(s).`,
    targetId: `channel-workflow-event:${workspaceId}:${trigger}:${eventId}`,
    targetType: 'ChannelWorkflowEvent',
  };
  const nextSnapshot =
    createdRuns.length > 0 || !existingAuditEvent
      ? await store.putSnapshot(workspaceId, {
          ...snapshot,
          auditEvents: [batchAuditEvent, ...runAuditEvents, ...createdMessageAuditEvents, ...snapshot.auditEvents],
          channelMessages: [
            ...createdMessages,
            ...snapshot.channelMessages.filter(
              (message) => !createdMessages.some((createdMessage) => createdMessage.id === message.id),
            ),
          ],
          channelWorkflowRuns: [
            ...createdRuns,
            ...snapshot.channelWorkflowRuns.filter((run) => !createdRuns.some((createdRun) => createdRun.id === run.id)),
          ],
          workflowOutboxItems: [
            ...externalReceipts,
            ...snapshot.workflowOutboxItems.filter((item) => !externalReceipts.some((receipt) => receipt.id === item.id)),
          ],
        })
      : snapshot;

  return {
    auditEvent: batchAuditEvent,
    createdMessages: allCreatedMessages,
    externalReceipts: allExternalReceipts,
    runs: allRuns,
    snapshot: nextSnapshot,
  };
};

const latestWorkflowAgentRun = (snapshot: CognitiveOsSnapshot, runId: string) =>
  snapshot.agentRuntimeRuns.find((agentRun) => agentRun.inputRefs.includes(`channel-workflow-run:${runId}`));

const resolveWorkflowAgentOutputText = (snapshot: CognitiveOsSnapshot, runId: string) => {
  const agentRun = latestWorkflowAgentRun(snapshot, runId);
  const messageOutputs = agentRun
    ? agentRun.outputRefs.flatMap((outputRef) => {
        const message = snapshot.channelMessages.find((candidate) => candidate.id === outputRef);

        return message?.content ? [message.content] : [];
      })
    : [];
  const outputText = agentRun?.outputSummary?.trim() || messageOutputs.join('\n\n').trim();

  return {
    agentRun,
    outputText: outputText || 'Agent 输出已生成，等待人工审阅后路由。',
  };
};

const workflowRouteSourceRefs = ({
  agentRunId,
  channelId,
  draftId,
  route,
  runId,
  step,
}: {
  agentRunId?: string;
  channelId: string;
  draftId: string;
  route: WorkflowOutputRoute;
  runId: string;
  step: ChannelWorkflowStepDetail;
}) =>
  uniqueStrings([
    `channel:${channelId}`,
    `channel-workflow-draft:${draftId}`,
    `channel-workflow-run:${runId}`,
    `channel-workflow-step:${step.id}`,
    `channel-workflow-route:${route.id}`,
    ...(agentRunId ? [`agent-runtime-run:${agentRunId}`] : []),
    ...(step.config.sourceRefs ?? []),
  ]);

const buildWorkflowCanvasBlock = ({
  actor,
  canvas,
  existingBlocks,
  now,
  outputText,
  route,
  sourceRefs,
}: {
  actor: ChannelMember;
  canvas: ChannelCanvas;
  existingBlocks: ChannelCanvasBlock[];
  now: string;
  outputText: string;
  route: WorkflowOutputRoute;
  sourceRefs: string[];
}) => {
  const order =
    Math.max(0, ...existingBlocks.filter((candidate) => candidate.canvasId === canvas.id).map((candidate) => candidate.order)) +
    1;

  return {
    id: `canvas-block-${canvas.id}-workflow-${compactResourceBatchId(route.id)}-${compactResourceBatchId(now)}`,
    body: outputText,
    canvasId: canvas.id,
    channelId: canvas.channelId,
    createdAt: now,
    createdBy: actor.id,
    kind: 'note' as const,
    linkedIdeaIds: [],
    linkedSignalIds: [],
    order,
    sourceRefs,
    title: 'Workflow Agent 输出',
    updatedAt: now,
  };
};

const buildWorkflowListItem = ({
  actor,
  existingItems,
  list,
  now,
  outputText,
  route,
  sourceRefs,
}: {
  actor: ChannelMember;
  existingItems: ChannelListItem[];
  list: ChannelList;
  now: string;
  outputText: string;
  route: WorkflowOutputRoute;
  sourceRefs: string[];
}) => {
  const primaryField = list.fields.find((field) => field.required) ?? list.fields[0];
  const fieldValues = Object.fromEntries(
    list.fields.map((field) => {
      if (field.id === primaryField?.id) {
        return [field.id, outputText];
      }

      if (field.id === 'owner') {
        return [field.id, actor.id];
      }

      if (field.type === 'status' || field.type === 'select') {
        return [field.id, field.options?.[0] ?? null];
      }

      return [field.id, null];
    }),
  ) as ChannelListItem['fieldValues'];
  const order =
    Math.max(0, ...existingItems.filter((candidate) => candidate.listId === list.id).map((candidate) => candidate.order)) + 1;

  return {
    id: `list-item-${list.id}-workflow-${compactResourceBatchId(route.id)}-${compactResourceBatchId(now)}`,
    channelId: list.channelId,
    createdAt: now,
    createdBy: actor.id,
    fieldValues,
    linkedIdeaIds: [],
    linkedSignalIds: [],
    listId: list.id,
    order,
    sourceRefs,
    status: 'open' as const,
    title: outputText.length > 48 ? `${outputText.slice(0, 45)}...` : outputText,
    updatedAt: now,
  };
};

const buildWorkflowOpportunityDraft = ({
  channelId,
  draftTitle,
  now,
  outputText,
  route,
  runId,
  sourceRefs,
}: {
  channelId: string;
  draftTitle: string;
  now: string;
  outputText: string;
  route: WorkflowOutputRoute;
  runId: string;
  sourceRefs: string[];
}): Opportunity => ({
  id: `opp-workflow-${compactResourceBatchId(runId)}-${compactResourceBatchId(route.id)}-${compactResourceBatchId(now)}`,
  businessImpact: 60,
  channelIds: [channelId],
  createdAt: now,
  evidenceRefs: sourceRefs,
  evidenceStrength: 0.55,
  heatScore: 58,
  hypothesisIds: [],
  knowledgeInteractionIds: [],
  knowledgeSupport: 0.35,
  ontologyRefs: [],
  relatedIdeaIds: [],
  riskLevel: 'L1',
  signalIds: [],
  sourceRefs: [
    {
      id: runId,
      label: draftTitle,
      occurredAt: now,
      parentId: channelId,
      type: 'manual',
    },
  ],
  status: 'emerging',
  summary: `来自 Workflow Agent 输出的机会草稿，需要人工补充证据、假设和业务影响判断。\n${outputText}`,
  title: `Workflow Agent 机会草稿：${draftTitle}`,
  updatedAt: now,
});

const buildChannelWorkflowCommandAuditSourceRefs = (
  commandId: ChannelWorkflowCommandId,
  message: ChannelMessage,
  extraRefs: string[] = [],
) =>
  uniqueStrings([
    `channel:${message.channelId}`,
    `channel-command:/${commandId}`,
    `channel-message:${message.id}`,
    ...extraRefs,
  ]);

const withAuditSourceRefs = (event: AuditEvent, sourceRefs: string[]): AuditEvent => ({
  ...event,
  metadata: {
    ...event.metadata,
    sourceRefs: uniqueStrings([
      ...(isStringArray(event.metadata?.sourceRefs) ? event.metadata.sourceRefs : []),
      ...sourceRefs,
    ]),
  },
});

const isChannelMessageUserFlag = (value: unknown): value is ChannelMessageUserFlag =>
  value === 'later' || value === 'saved';

const resolveChannelWorkflowCommandIdempotencyKey = ({
  body,
  channelId,
  request,
  workspaceId,
}: {
  body: {
    actorId: string;
    commandId: ChannelWorkflowCommandId;
    ideaId?: string;
    idempotencyKey?: string;
    payload: string;
    replyToMessageId?: string;
    sharedPost?: ChannelMessage['sharedPost'];
  };
  channelId: string;
  request: Request;
  workspaceId: string;
}) => {
  const explicitKey = request.headers.get('idempotency-key')?.trim() || body.idempotencyKey?.trim();
  if (explicitKey) {
    return explicitKey;
  }

  const sharedPostKey = body.sharedPost
    ? [
        body.sharedPost.title.trim(),
        body.sharedPost.url?.trim() ?? '',
        body.sharedPost.sourceLabel?.trim() ?? '',
      ].join('|')
    : 'no-shared-post';

  return [
    'resource-batch:channel-workflow-command',
    workspaceId,
    channelId,
    body.actorId,
    body.commandId,
    body.ideaId ?? 'no-idea',
    body.replyToMessageId ?? 'no-reply',
    body.payload.trim(),
    sharedPostKey,
  ].join(':');
};

const findChannelWorkflowCommandReplayMessage = (
  snapshot: CognitiveOsSnapshot,
  receipt: BackendResourceMutationBatchReceipt,
) => {
  const messageStep = receipt.steps.find(
    (step) => step.tableName === 'channel_messages' && step.status === 'succeeded',
  );
  return messageStep
    ? snapshot.channelMessages.find((message) => message.id === messageStep.resourceId)
    : undefined;
};

const getResourceLikeId = (row: unknown) => {
  const candidate = row as {
    id?: string;
    packageId?: string;
    targetSystem?: string;
  };

  return candidate.id ?? candidate.packageId ?? candidate.targetSystem;
};

const upsertResourceRow = (
  repository: CognitiveOsResourceRepository,
  workspaceId: string,
  tableName: ResourceTableName,
  row: unknown,
) =>
  (
    repository.upsert as (
      workspaceId: string,
      tableName: ResourceTableName,
      row: unknown,
    ) => Promise<unknown>
  )(workspaceId, tableName, row);

const deleteResourceRow = (
  repository: CognitiveOsResourceRepository,
  workspaceId: string,
  tableName: ResourceTableName,
  resourceId: string,
) =>
  (
    repository.delete as (
      workspaceId: string,
      tableName: ResourceTableName,
      resourceId: string,
    ) => Promise<unknown>
  )(workspaceId, tableName, resourceId);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const isChannelDiscussionSensitivity = (value: unknown): value is ChannelDiscussion['sensitivity'] =>
  typeof value === 'string' && channelDiscussionSensitivityValues.has(value as ChannelDiscussion['sensitivity']);

const isChannelPinnedItemKind = (value: unknown): value is ChannelPinnedItem['kind'] =>
  typeof value === 'string' && channelPinnedItemKindValues.has(value as ChannelPinnedItem['kind']);

const isNonEmptyStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string' && !!item.trim());

const parseAuditExportTime = (value: string | null) => {
  if (!value) {
    return undefined;
  }

  const timestamp = Date.parse(value);

  return Number.isFinite(timestamp) ? timestamp : undefined;
};

const defaultAuditExportLimit = 100;
const maxAuditExportLimit = 500;

const parseAuditExportPositiveInteger = (value: string | null, fallback: number, max?: number) => {
  const normalizedValue = value?.trim();
  if (!normalizedValue) {
    return fallback;
  }

  const parsed = Number(normalizedValue);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return fallback;
  }

  return max === undefined ? parsed : Math.min(parsed, max);
};

const parseAuditExportCursor = (value: string | null) => {
  const normalizedValue = value?.trim();
  if (!normalizedValue) {
    return 0;
  }

  const parsed = Number(normalizedValue);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0;
};

const governanceDiscoveryAuditAction: AuditEvent['action'] = 'channel_artifact.governance_discovery_recorded';

const auditMetadataText = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];

  return typeof value === 'string' ? value : undefined;
};

const auditMetadataBoolean = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];

  return value === true || value === 'true';
};

const isWorkArtifactGovernanceDiscoveryAuditEvent = (event: AuditEvent) =>
  event.action === governanceDiscoveryAuditAction &&
  (event.targetType === 'ChannelCanvasBlock' || event.targetType === 'ChannelListItem');

const parseAuditExportIntegrationFilter = (value: string | null): Exclude<AuditExportIntegrationFilter, 'all'> | undefined => {
  const normalizedValue = value?.trim();

  return normalizedValue === 'agenthub' ||
    normalizedValue === 'ontocore' ||
    normalizedValue === 'slack_fanout' ||
    normalizedValue === 'jira_fanout'
    ? normalizedValue
    : undefined;
};

const filterAuditEventsForExportRequest = (events: AuditEvent[], url: URL) => {
  const actor = url.searchParams.get('actor')?.trim().toLowerCase();
  const action = url.searchParams.get('action')?.trim();
  const targetType = url.searchParams.get('targetType')?.trim();
  const governance = url.searchParams.get('governance')?.trim();
  const governanceSeverity = url.searchParams.get('governanceSeverity')?.trim();
  const governanceExportEligibility = url.searchParams.get('governanceExportEligibility')?.trim();
  const governanceLegalHold = url.searchParams.get('governanceLegalHold')?.trim();
  const integration = parseAuditExportIntegrationFilter(url.searchParams.get('integration'));
  const from = parseAuditExportTime(url.searchParams.get('from'));
  const to = parseAuditExportTime(url.searchParams.get('to'));

  return events.filter((event) => {
    if (integration && !isNexaosIntegrationAuditEvent(event, integration)) {
      return false;
    }

    if (governance === 'work_artifact' && !isWorkArtifactGovernanceDiscoveryAuditEvent(event)) {
      return false;
    }

    if (governanceSeverity && auditMetadataText(event.metadata, 'severity') !== governanceSeverity) {
      return false;
    }

    if (
      governanceExportEligibility &&
      auditMetadataText(event.metadata, 'exportEligibility') !== governanceExportEligibility
    ) {
      return false;
    }

    if (governanceLegalHold) {
      const legalHoldRecommended = auditMetadataBoolean(event.metadata, 'legalHoldRecommended');

      if (governanceLegalHold === 'recommended' && !legalHoldRecommended) {
        return false;
      }

      if (governanceLegalHold === 'not_recommended' && legalHoldRecommended) {
        return false;
      }
    }

    if (actor && !event.actor.toLowerCase().includes(actor)) {
      return false;
    }

    if (action && event.action !== action) {
      return false;
    }

    if (targetType && event.targetType !== targetType) {
      return false;
    }

    const createdAt = parseAuditExportTime(event.createdAt);
    if (createdAt === undefined) {
      return from === undefined && to === undefined;
    }

    if (from !== undefined && createdAt < from) {
      return false;
    }

    if (to !== undefined && createdAt > to) {
      return false;
    }

    return true;
  });
};

const paginateAuditEventsForExportRequest = (events: AuditEvent[], url: URL) => {
  const filteredEvents = filterAuditEventsForExportRequest(events, url);
  const limit = parseAuditExportPositiveInteger(
    url.searchParams.get('limit'),
    defaultAuditExportLimit,
    maxAuditExportLimit,
  );
  const cursorOffset = parseAuditExportCursor(url.searchParams.get('cursor'));
  const pageEvents = filteredEvents.slice(cursorOffset, cursorOffset + limit);
  const nextOffset = cursorOffset + pageEvents.length;

  return {
    events: pageEvents,
    pagination: {
      cursor: String(cursorOffset),
      limit,
      nextCursor: nextOffset < filteredEvents.length ? String(nextOffset) : null,
      returnedEvents: pageEvents.length,
      totalMatchingEvents: filteredEvents.length,
    },
  };
};

const buildResourceMutationApi = (
  repository: CognitiveOsResourceRepository,
  workspaceId: string,
): BackendResourceMutationApi => ({
  deleteResource: async <Row = unknown>(tableName: ResourceTableName, resourceId: string) =>
    deleteResourceRow(repository, workspaceId, tableName, resourceId) as Promise<Row | undefined>,
  patchResource: async <Row = unknown>(tableName: ResourceTableName, resourceId: string, patch: Partial<Row>) => {
    const existing = await repository.get(workspaceId, tableName, resourceId);

    if (!existing) {
      throw new Error(`${resourceId} was not found.`);
    }

    const row = { ...(existing as object), ...(patch as object) };
    const bodyResourceId = getResourceLikeId(row);
    if (bodyResourceId && bodyResourceId !== resourceId) {
      throw new Error(`Resource id ${bodyResourceId} does not match path id ${resourceId}.`);
    }

    return upsertResourceRow(repository, workspaceId, tableName, row) as Promise<Row>;
  },
  upsertResource: async <Row = unknown>(tableName: ResourceTableName, row: Row, resourceId?: string) => {
    const bodyResourceId = getResourceLikeId(row);
    const resolvedResourceId = resourceId ?? bodyResourceId;

    if (!resolvedResourceId) {
      throw new Error('Resource id is required.');
    }

    if (bodyResourceId && bodyResourceId !== resolvedResourceId) {
      throw new Error(`Resource id ${bodyResourceId} does not match path id ${resolvedResourceId}.`);
    }

    return upsertResourceRow(repository, workspaceId, tableName, {
      ...(row as object),
      ...(!bodyResourceId ? { id: resolvedResourceId } : {}),
    }) as Promise<Row>;
  },
});

const createUpsertResourceMutationStep = (
  id: string,
  tableName: ResourceTableName,
  row: unknown,
  resourceId: string,
): BackendResourceMutationStep => ({
  id,
  operation: 'upsert',
  resourceId,
  row,
  tableName,
  run: (api) => api.upsertResource(tableName, row, resourceId),
});

const createDeleteResourceMutationStep = (
  id: string,
  tableName: ResourceTableName,
  resourceId: string,
): BackendResourceMutationStep => ({
  id,
  operation: 'delete',
  resourceId,
  tableName,
  run: (api) => api.deleteResource(tableName, resourceId),
});

const loadGovernanceApprovalDecisionSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [
    snapshot,
    actions,
    auditEvents,
    channelMembers,
    channelMessages,
    channels,
    knowledgeInteractionRecords,
    signals,
    workflowOutboxItems,
  ] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'actions'),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'channel_members'),
    repository.list(workspaceId, 'channel_messages'),
    repository.list(workspaceId, 'channels'),
    repository.list(workspaceId, 'knowledge_interaction_records'),
    repository.list(workspaceId, 'signals'),
    repository.list(workspaceId, 'workflow_outbox_items'),
  ]);

  return {
    ...snapshot,
    actions,
    auditEvents,
    channelMembers,
    channelMessages,
    channels,
    knowledgeInteractionRecords,
    signals,
    workflowOutboxItems,
  };
};

const loadChannelParticipantMutationSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [snapshot, auditEvents, channelMembers, channelMessages, channels] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'channel_members'),
    repository.list(workspaceId, 'channel_messages'),
    repository.list(workspaceId, 'channels'),
  ]);

  return {
    ...snapshot,
    auditEvents,
    channelMembers,
    channelMessages,
    channels,
  };
};

const loadChannelCollaborationMutationSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [
    snapshot,
    auditEvents,
    channelDiscussions,
    channelMembers,
    channelMessages,
    channelPinnedItems,
    channels,
    channelThreads,
  ] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'channel_discussions'),
    repository.list(workspaceId, 'channel_members'),
    repository.list(workspaceId, 'channel_messages'),
    repository.list(workspaceId, 'channel_pinned_items'),
    repository.list(workspaceId, 'channels'),
    repository.list(workspaceId, 'channel_threads'),
  ]);

  return {
    ...snapshot,
    auditEvents,
    channelDiscussions,
    channelMembers,
    channelMessages,
    channelPinnedItems,
    channels,
    channelThreads,
  };
};

const loadChannelWorkArtifactMutationSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [
    snapshot,
    auditEvents,
    channelCanvasBlocks,
    channelCanvases,
    channelDiscussions,
    channelHuddleNotes,
    channelListItems,
    channelLists,
    channelMembers,
    channelMessages,
    channels,
    opportunities,
    signals,
  ] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'channel_canvas_blocks'),
    repository.list(workspaceId, 'channel_canvases'),
    repository.list(workspaceId, 'channel_discussions'),
    repository.list(workspaceId, 'channel_huddle_notes'),
    repository.list(workspaceId, 'channel_list_items'),
    repository.list(workspaceId, 'channel_lists'),
    repository.list(workspaceId, 'channel_members'),
    repository.list(workspaceId, 'channel_messages'),
    repository.list(workspaceId, 'channels'),
    repository.list(workspaceId, 'opportunities'),
    repository.list(workspaceId, 'signals'),
  ]);

  return {
    ...snapshot,
    auditEvents,
    channelCanvasBlocks,
    channelCanvases,
    channelDiscussions,
    channelHuddleNotes,
    channelListItems,
    channelLists,
    channelMembers,
    channelMessages,
    channels,
    opportunities,
    signals,
  };
};

const loadChannelWorkflowCommandSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [
    snapshot,
    actions,
    auditEvents,
    channelCanvasBlocks,
    channelCanvases,
    channelDiscussions,
    channelListItems,
    channelLists,
    channelMembers,
    channelMessages,
    channels,
    cognitiveDiffs,
    ideas,
    knowledgeCandidates,
    signals,
    workflowOutboxItems,
  ] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'actions'),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'channel_canvas_blocks'),
    repository.list(workspaceId, 'channel_canvases'),
    repository.list(workspaceId, 'channel_discussions'),
    repository.list(workspaceId, 'channel_list_items'),
    repository.list(workspaceId, 'channel_lists'),
    repository.list(workspaceId, 'channel_members'),
    repository.list(workspaceId, 'channel_messages'),
    repository.list(workspaceId, 'channels'),
    repository.list(workspaceId, 'cognitive_diffs'),
    repository.list(workspaceId, 'ideas'),
    repository.list(workspaceId, 'knowledge_candidates'),
    repository.list(workspaceId, 'signals'),
    repository.list(workspaceId, 'workflow_outbox_items'),
  ]);

  return {
    ...snapshot,
    actions,
    auditEvents,
    channelCanvasBlocks,
    channelCanvases,
    channelDiscussions,
    channelListItems,
    channelLists,
    channelMembers,
    channelMessages,
    channels,
    cognitiveDiffs,
    ideas,
    knowledgeCandidates,
    signals,
    workflowOutboxItems,
  };
};

const loadDailyCognitiveDiffSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [
    snapshot,
    auditEvents,
    channelMembers,
    channelMessages,
    channels,
    cognitiveDiffs,
    externalInformationScanRuns,
  ] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'channel_members'),
    repository.list(workspaceId, 'channel_messages'),
    repository.list(workspaceId, 'channels'),
    repository.list(workspaceId, 'cognitive_diffs'),
    repository.list(workspaceId, 'external_information_scan_runs'),
  ]);

  return {
    ...snapshot,
    auditEvents,
    channelMembers,
    channelMessages,
    channels,
    cognitiveDiffs,
    externalInformationScanRuns,
  };
};

const loadSignalHubSearchAnswerSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [
    snapshot,
    actions,
    agentRuntimeRuns,
    auditEvents,
    channelCanvasBlocks,
    channelCanvases,
    channelDiscussions,
    channelHuddleNotes,
    channelListItems,
    channelLists,
    channelMembers,
    channelMessages,
    channelPinnedItems,
    channelThreads,
    channels,
    cognitiveDiffs,
    externalInformationScanRuns,
    externalInformationSources,
    externalScannerJobs,
    ideas,
    knowledgeCandidates,
    knowledgeInteractionRecords,
    opportunities,
    signals,
  ] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'actions'),
    repository.list(workspaceId, 'agent_runtime_runs'),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'channel_canvas_blocks'),
    repository.list(workspaceId, 'channel_canvases'),
    repository.list(workspaceId, 'channel_discussions'),
    repository.list(workspaceId, 'channel_huddle_notes'),
    repository.list(workspaceId, 'channel_list_items'),
    repository.list(workspaceId, 'channel_lists'),
    repository.list(workspaceId, 'channel_members'),
    repository.list(workspaceId, 'channel_messages'),
    repository.list(workspaceId, 'channel_pinned_items'),
    repository.list(workspaceId, 'channel_threads'),
    repository.list(workspaceId, 'channels'),
    repository.list(workspaceId, 'cognitive_diffs'),
    repository.list(workspaceId, 'external_information_scan_runs'),
    repository.list(workspaceId, 'external_information_sources'),
    repository.list(workspaceId, 'external_scanner_jobs'),
    repository.list(workspaceId, 'ideas'),
    repository.list(workspaceId, 'knowledge_candidates'),
    repository.list(workspaceId, 'knowledge_interaction_records'),
    repository.list(workspaceId, 'opportunities'),
    repository.list(workspaceId, 'signals'),
  ]);

  return {
    ...snapshot,
    actions,
    agentRuntimeRuns,
    auditEvents,
    channelCanvasBlocks,
    channelCanvases,
    channelDiscussions,
    channelHuddleNotes,
    channelListItems,
    channelLists,
    channelMembers,
    channelMessages,
    channelPinnedItems,
    channelThreads,
    channels,
    cognitiveDiffs,
    externalInformationScanRuns,
    externalInformationSources,
    externalScannerJobs,
    ideas,
    knowledgeCandidates,
    knowledgeInteractionRecords,
    opportunities,
    signals,
  };
};

const loadExternalScannerResultSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [snapshot, externalInformationScanRuns, externalInformationSources, externalScannerJobs] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'external_information_scan_runs'),
    repository.list(workspaceId, 'external_information_sources'),
    repository.list(workspaceId, 'external_scanner_jobs'),
  ]);

  return {
    ...snapshot,
    externalInformationScanRuns,
    externalInformationSources,
    externalScannerJobs,
  };
};

const loadActionDecisionSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [snapshot, actions, auditEvents, channelMembers, workflowOutboxItems] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'actions'),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'channel_members'),
    repository.list(workspaceId, 'workflow_outbox_items'),
  ]);

  return {
    ...snapshot,
    actions,
    auditEvents,
    channelMembers,
    workflowOutboxItems,
  };
};

const loadApprovedActionIdeaPromotionSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [snapshot, actions, auditEvents, cognitiveDiffs, ideas, knowledgeCandidates] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'actions'),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'cognitive_diffs'),
    repository.list(workspaceId, 'ideas'),
    repository.list(workspaceId, 'knowledge_candidates'),
  ]);

  return {
    ...snapshot,
    actions,
    auditEvents,
    cognitiveDiffs,
    ideas,
    knowledgeCandidates,
  };
};

const loadValidationExperimentActionQueueSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [snapshot, actions, auditEvents, ideas, workflowOutboxItems] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'actions'),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'ideas'),
    repository.list(workspaceId, 'workflow_outbox_items'),
  ]);

  return {
    ...snapshot,
    actions,
    auditEvents,
    ideas,
    workflowOutboxItems,
  };
};

const loadIdeaOwnerAssignmentSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [snapshot, auditEvents, channelMembers, ideas] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'channel_members'),
    repository.list(workspaceId, 'ideas'),
  ]);

  return {
    ...snapshot,
    auditEvents,
    channelMembers,
    ideas,
  };
};

const loadAgentRuntimeSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [
    snapshot,
    actions,
    agentMemories,
    agentRuntimeRuns,
    agentSkills,
    auditEvents,
    channelCanvasBlocks,
    channelCanvases,
    channelListItems,
    channelLists,
    channelMembers,
    channelMessages,
    channels,
    cognitiveDiffs,
    externalInformationScanRuns,
    externalInformationSources,
    ideas,
    knowledgeCandidates,
    managedAgents,
  ] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'actions'),
    repository.list(workspaceId, 'agent_memories'),
    repository.list(workspaceId, 'agent_runtime_runs'),
    repository.list(workspaceId, 'agent_skills'),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'channel_canvas_blocks'),
    repository.list(workspaceId, 'channel_canvases'),
    repository.list(workspaceId, 'channel_list_items'),
    repository.list(workspaceId, 'channel_lists'),
    repository.list(workspaceId, 'channel_members'),
    repository.list(workspaceId, 'channel_messages'),
    repository.list(workspaceId, 'channels'),
    repository.list(workspaceId, 'cognitive_diffs'),
    repository.list(workspaceId, 'external_information_scan_runs'),
    repository.list(workspaceId, 'external_information_sources'),
    repository.list(workspaceId, 'ideas'),
    repository.list(workspaceId, 'knowledge_candidates'),
    repository.list(workspaceId, 'managed_agents'),
  ]);

  return {
    ...snapshot,
    actions,
    agentMemories,
    agentRuntimeRuns,
    agentSkills,
    auditEvents,
    channelCanvasBlocks,
    channelCanvases,
    channelListItems,
    channelLists,
    channelMembers,
    channelMessages,
    channels,
    cognitiveDiffs,
    externalInformationScanRuns,
    externalInformationSources,
    ideas,
    knowledgeCandidates,
    managedAgents,
  };
};

const loadChannelIdeaCandidateReviewSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [snapshot, actions, auditEvents, channelMembers, channelMessages, channels, ideas, knowledgeCandidates] =
    await Promise.all([
      store.getSnapshot(workspaceId),
      repository.list(workspaceId, 'actions'),
      repository.list(workspaceId, 'audit_events'),
      repository.list(workspaceId, 'channel_members'),
      repository.list(workspaceId, 'channel_messages'),
      repository.list(workspaceId, 'channels'),
      repository.list(workspaceId, 'ideas'),
      repository.list(workspaceId, 'knowledge_candidates'),
    ]);

  return {
    ...snapshot,
    actions,
    auditEvents,
    channelMembers,
    channelMessages,
    channels,
    ideas,
    knowledgeCandidates,
  };
};

const loadChannelKnowledgePacketReviewSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [
    snapshot,
    actions,
    auditEvents,
    channelKnowledgePackets,
    channelMembers,
    channelMessages,
    channels,
    ideas,
    knowledgeCandidates,
    workflowOutboxItems,
  ] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'actions'),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'channel_knowledge_packets'),
    repository.list(workspaceId, 'channel_members'),
    repository.list(workspaceId, 'channel_messages'),
    repository.list(workspaceId, 'channels'),
    repository.list(workspaceId, 'ideas'),
    repository.list(workspaceId, 'knowledge_candidates'),
    repository.list(workspaceId, 'workflow_outbox_items'),
  ]);

  return {
    ...snapshot,
    actions,
    auditEvents,
    channelKnowledgePacketStatuses: {
      ...snapshot.channelKnowledgePacketStatuses,
      ...Object.fromEntries(channelKnowledgePackets.map((packet) => [packet.id, packet.reviewStatus])),
    },
    channelMembers,
    channelMessages,
    channels,
    ideas,
    knowledgeCandidates,
    workflowOutboxItems,
  };
};

const loadIdeaResearchCompletionSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [snapshot, auditEvents, ideas, knowledgeCandidates] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'ideas'),
    repository.list(workspaceId, 'knowledge_candidates'),
  ]);

  return {
    ...snapshot,
    auditEvents,
    ideas,
    knowledgeCandidates,
  };
};

const loadProjectPackageCommandSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [snapshot, auditEvents, ideas, projectPackages, workflowOutboxItems] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'ideas'),
    repository.list(workspaceId, 'project_initiation_packages'),
    repository.list(workspaceId, 'workflow_outbox_items'),
  ]);

  return {
    ...snapshot,
    auditEvents,
    ideas,
    projectStatuses: {
      ...snapshot.projectStatuses,
      ...Object.fromEntries(projectPackages.map((projectPackage) => [projectPackage.ideaId, projectPackage.status])),
    },
    workflowOutboxItems,
  };
};

const loadProductionWorkOrderTransitionSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [snapshot, auditEvents, ideas, productionWorkOrders, workflowOutboxItems] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'ideas'),
    repository.list(workspaceId, 'production_work_orders'),
    repository.list(workspaceId, 'workflow_outbox_items'),
  ]);

  return {
    ...snapshot,
    auditEvents,
    ideas,
    workOrderOverrides: {
      ...snapshot.workOrderOverrides,
      ...Object.fromEntries(productionWorkOrders.map((workOrder) => [workOrder.id, workOrder])),
    },
    workflowOutboxItems,
  };
};

const loadWorkOrderLearningSyncSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [snapshot, auditEvents, ideas, learningEntries, productionWorkOrders, workflowOutboxItems] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'ideas'),
    repository.list(workspaceId, 'work_order_learning_entries'),
    repository.list(workspaceId, 'production_work_orders'),
    repository.list(workspaceId, 'workflow_outbox_items'),
  ]);

  return {
    ...snapshot,
    auditEvents,
    ideas,
    learningEntryOverrides: {
      ...snapshot.learningEntryOverrides,
      ...Object.fromEntries(learningEntries.map((entry) => [entry.id, entry])),
    },
    workOrderOverrides: {
      ...snapshot.workOrderOverrides,
      ...Object.fromEntries(productionWorkOrders.map((workOrder) => [workOrder.id, workOrder])),
    },
    workflowOutboxItems,
  };
};

const loadLearningImpactSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [
    snapshot,
    auditEvents,
    ideas,
    opportunities,
    projectPackages,
    productionWorkOrders,
    signals,
    learningEntries,
  ] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'ideas'),
    repository.list(workspaceId, 'opportunities'),
    repository.list(workspaceId, 'project_initiation_packages'),
    repository.list(workspaceId, 'production_work_orders'),
    repository.list(workspaceId, 'signals'),
    repository.list(workspaceId, 'work_order_learning_entries'),
  ]);

  return {
    ...snapshot,
    auditEvents,
    ideas,
    learningEntryOverrides: {
      ...snapshot.learningEntryOverrides,
      ...Object.fromEntries(learningEntries.map((entry) => [entry.id, entry])),
    },
    opportunities,
    projectStatuses: {
      ...snapshot.projectStatuses,
      ...Object.fromEntries(projectPackages.map((projectPackage) => [projectPackage.ideaId, projectPackage.status])),
    },
    signals,
    workOrderOverrides: {
      ...snapshot.workOrderOverrides,
      ...Object.fromEntries(productionWorkOrders.map((workOrder) => [workOrder.id, workOrder])),
    },
  };
};

const loadReviewKnowledgeIntakeSyncSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [
    snapshot,
    auditEvents,
    connectorJobs,
    knowledgeInteractionRecords,
    learningEntries,
    projectPackages,
    productionWorkOrders,
    workflowOutboxItems,
  ] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'connector_jobs'),
    repository.list(workspaceId, 'knowledge_interaction_records'),
    repository.list(workspaceId, 'work_order_learning_entries'),
    repository.list(workspaceId, 'project_initiation_packages'),
    repository.list(workspaceId, 'production_work_orders'),
    repository.list(workspaceId, 'workflow_outbox_items'),
  ]);

  return {
    ...snapshot,
    auditEvents,
    connectorJobs: mergeRowsByExistingRecordId(snapshot.connectorJobs, connectorJobs),
    knowledgeInteractionRecords,
    learningEntryOverrides: {
      ...snapshot.learningEntryOverrides,
      ...Object.fromEntries(learningEntries.map((entry) => [entry.id, entry])),
    },
    projectStatuses: {
      ...snapshot.projectStatuses,
      ...Object.fromEntries(projectPackages.map((projectPackage) => [projectPackage.ideaId, projectPackage.status])),
    },
    workOrderOverrides: {
      ...snapshot.workOrderOverrides,
      ...Object.fromEntries(productionWorkOrders.map((workOrder) => [workOrder.id, workOrder])),
    },
    workflowOutboxItems,
  };
};

const loadKnowledgePlatformCallbackSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [
    snapshot,
    auditEvents,
    channelMembers,
    channelMessages,
    channels,
    knowledgeInteractionRecords,
    opportunities,
    signals,
    workflowOutboxItems,
  ] =
    await Promise.all([
      store.getSnapshot(workspaceId),
      repository.list(workspaceId, 'audit_events'),
      repository.list(workspaceId, 'channel_members'),
      repository.list(workspaceId, 'channel_messages'),
      repository.list(workspaceId, 'channels'),
      repository.list(workspaceId, 'knowledge_interaction_records'),
      repository.list(workspaceId, 'opportunities'),
      repository.list(workspaceId, 'signals'),
      repository.list(workspaceId, 'workflow_outbox_items'),
    ]);

  return {
    ...snapshot,
    auditEvents,
    channelMembers,
    channelMessages,
    // 种子频道只在内存 store,持久化 repository 里没有;直接用 repository 的 channels 会漏掉种子频道,
    // 导致 ontologyChangeTaskCreated 回调按 channelId 找不到发起频道 → 不建频道卡片。
    // 改为 repository ∪ store(repository 优先),既保留运行时新建频道,也覆盖种子频道。
    channels: [...channels, ...(snapshot.channels ?? []).filter((seed) => !channels.some((c) => c.id === seed.id))],
    knowledgeInteractionRecords,
    opportunities,
    signals,
    workflowOutboxItems,
  };
};

const hasResourceChanged = (before: unknown, after: unknown) => JSON.stringify(before) !== JSON.stringify(after);

const compactResourceBatchId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const compactSignalHubContractId = (value: string) =>
  compactResourceBatchId(value.trim().toLowerCase()).replace(/^-+|-+$/g, '') || 'local-record';

const signalHubLocalReceipt = (localRecordId: string, idempotencyKey: string) => ({
  id: `receipt-${localRecordId}`,
  idempotencyKey,
  localRecordId,
  status: 'stored' as const,
});

const toSignalHubStringArray = (value: unknown) =>
  Array.isArray(value)
    ? uniqueStrings(value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()))
    : [];

const isChannelWorkflowContextScope = (value: unknown): value is ChannelWorkflowContextScope =>
  isRecord(value) &&
  typeof value.channelId === 'string' &&
  toSignalHubStringArray(value.sourceRefs).length > 0 &&
  toSignalHubStringArray(value.permissionScope).length > 0;

const optionalRecordMetadata = (value: unknown) => (isRecord(value) ? value : undefined);

const signalHubIdempotencyKey = ({
  body,
  fallback,
  request,
}: {
  body: Record<string, unknown>;
  fallback: string;
  request: Request;
}) => request.headers.get('idempotency-key')?.trim() || (typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim() : '') || fallback;

const signalHubActorName = (snapshot: CognitiveOsSnapshot, actorId: string) =>
  snapshot.channelMembers.find((member) => member.id === actorId)?.name ?? actorId;

const signalHubLocalAuditEvent = ({
  action,
  actor,
  createdAt,
  metadata = {},
  sourceRefs,
  summary,
  targetId,
  targetType,
}: {
  action: AuditEvent['action'];
  actor: string;
  createdAt: string;
  metadata?: Record<string, unknown>;
  sourceRefs: string[];
  summary: string;
  targetId: string;
  targetType: AuditEvent['targetType'];
}): AuditEvent => ({
  action,
  actor,
  createdAt,
  id: `audit-${compactSignalHubContractId(action)}-${compactSignalHubContractId(targetId)}`,
  metadata: {
    ...metadata,
    sourceRefs,
  },
  summary,
  targetId,
  targetType,
});

const contextSignalSeverities = new Set<ContextSignalSeverity>(['info', 'warning', 'critical']);
const agentFeedbackRatings = new Set<AgentFeedbackRating>([
  'useful',
  'incomplete',
  'incorrect',
  'unsafe',
  'other',
]);

const workflowOutboxReplayableStatuses = new Set<WorkflowOutboxItem['status']>([
  'failed',
  'blocked',
  'dead_letter',
]);

const buildWorkflowOutboxReplayPayload = (item: WorkflowOutboxItem): WorkflowOutboxItem['payload'] => {
  if (item.kind !== 'external_action' || item.sourceType !== 'ChannelWorkflowRun') {
    return item.payload;
  }

  const { agentManagementReceipt, externalReceipt, ...payload } = item.payload;
  const replayReceiptHistory = Array.isArray(payload.replayReceiptHistory)
    ? payload.replayReceiptHistory.filter((entry): entry is Record<string, unknown> => isRecord(entry))
    : [];

  if (isRecord(externalReceipt)) {
    replayReceiptHistory.push({
      recordedAt: typeof externalReceipt.receivedAt === 'string' ? externalReceipt.receivedAt : item.updatedAt,
      receipt: externalReceipt,
      type: 'externalReceipt',
    });
  }

  if (isRecord(agentManagementReceipt)) {
    replayReceiptHistory.push({
      recordedAt:
        typeof agentManagementReceipt.receivedAt === 'string' ? agentManagementReceipt.receivedAt : item.updatedAt,
      receipt: agentManagementReceipt,
      type: 'agentManagementReceipt',
    });
  }

  return replayReceiptHistory.length > 0
    ? {
        ...payload,
        replayReceiptHistory,
      }
    : payload;
};

const replayWorkflowOutboxItemForOperations = ({
  actor,
  item,
  now,
  reason,
}: {
  actor: string;
  item: WorkflowOutboxItem;
  now: string;
  reason: string;
}): WorkflowOutboxItem | undefined => {
  if (!workflowOutboxReplayableStatuses.has(item.status)) {
    return undefined;
  }

  return {
    ...item,
    attempts: 0,
    blockedReason: undefined,
    claimedAt: undefined,
    claimedBy: undefined,
    completedAt: undefined,
    deadLetteredAt: undefined,
    lastErrorMessage: undefined,
    leaseExpiresAt: undefined,
    nextAttemptAt: now,
    payload: buildWorkflowOutboxReplayPayload(item),
    previousStatus: item.status,
    replayCount: (item.replayCount ?? 0) + 1,
    replayReason: reason,
    replayedAt: now,
    replayedBy: actor,
    status: 'queued',
    updatedAt: now,
  };
};

const restoreChannelWorkflowRunForExternalReceiptReplay = ({
  item,
  snapshot,
}: {
  item: WorkflowOutboxItem;
  snapshot: CognitiveOsSnapshot;
}): CognitiveOsSnapshot['channelWorkflowRuns'][number] | undefined => {
  if (item.kind !== 'external_action' || item.sourceType !== 'ChannelWorkflowRun') {
    return undefined;
  }

  const run = snapshot.channelWorkflowRuns.find((candidate) => candidate.id === item.sourceId);

  if (!run) {
    return undefined;
  }

  const draft = snapshot.channelWorkflowDrafts.find((candidate) => candidate.id === run.draftId);
  const payloadStepLabel =
    typeof item.payload.workflowStepLabel === 'string' && item.payload.workflowStepLabel.trim().length > 0
      ? item.payload.workflowStepLabel.trim()
      : undefined;
  const externalStepLabels = new Set(
    uniqueStrings([
      ...(payloadStepLabel ? [payloadStepLabel] : []),
      ...(draft?.stepDetails ?? []).filter((step) => step.type === 'external_action_request').map((step) => step.label),
    ]),
  );
  const matchesExternalStep = (stepLabel: string) =>
    externalStepLabels.size > 0
      ? externalStepLabels.has(stepLabel) ||
        Array.from(externalStepLabels).some((label) => stepLabel.startsWith(`${label}：`))
      : run.stepResults.some(
          (stepResult) =>
            stepResult.step === stepLabel &&
            stepResult.status !== 'complete' &&
            stepResult.status !== 'skipped',
        );

  const nextStepResults = run.stepResults.map((stepResult) =>
    matchesExternalStep(stepResult.step)
      ? {
          step: stepResult.step,
          status: 'waiting_external_receipt' as const,
        }
      : stepResult,
  );

  return {
    ...run,
    completedAt: undefined,
    failureReason: undefined,
    retryAvailable: false,
    sourceRefs: uniqueStrings([...run.sourceRefs, `workflow-outbox:${item.id}`]),
    status: 'in_progress',
    stepResults: nextStepResults,
  };
};

const connectorJobReplayableStatuses = new Set<ProjectManagementConnectorJob['status']>([
  'failed',
  'blocked',
  'dead_letter',
]);

const replayConnectorJobForOperations = ({
  actor,
  job,
  now,
  reason,
}: {
  actor: string;
  job: ProjectManagementConnectorJob;
  now: string;
  reason: string;
}): ProjectManagementConnectorJob | undefined => {
  if (!connectorJobReplayableStatuses.has(job.status)) {
    return undefined;
  }

  return {
    ...job,
    attempt: 1,
    blockedReason: undefined,
    claimedAt: undefined,
    claimedBy: undefined,
    deadLetteredAt: undefined,
    lastErrorCode: undefined,
    lastErrorMessage: undefined,
    leaseExpiresAt: undefined,
    nextRunAt: now,
    previousStatus: job.status,
    replayCount: (job.replayCount ?? 0) + 1,
    replayReason: reason,
    replayedAt: now,
    replayedBy: actor,
    retryable: false,
    status: 'queued',
    updatedAt: now,
  };
};

const mergeRowsByExistingRecordId = <Row extends { id: string }>(
  current: Record<string, Row>,
  rows: Row[],
): Record<string, Row> => ({
  ...current,
  ...Object.fromEntries(
    rows.map((row) => [
      Object.entries(current).find(([, currentRow]) => currentRow.id === row.id)?.[0] ?? row.id,
      row,
    ]),
  ),
});

const loadConnectorJobRunSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [snapshot, auditEvents, connectorJobs, connectorRequests, ideas] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'audit_events'),
    repository.list(workspaceId, 'connector_jobs'),
    repository.list(workspaceId, 'connector_requests'),
    repository.list(workspaceId, 'ideas'),
  ]);

  return {
    ...snapshot,
    auditEvents,
    connectorJobs: mergeRowsByExistingRecordId(snapshot.connectorJobs, connectorJobs),
    connectorRequests: mergeRowsByExistingRecordId(snapshot.connectorRequests, connectorRequests),
    ideas,
  };
};

const loadProjectManagementStatusCallbackSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [snapshot, auditEvents, connectorJobs, connectorRequests, ideas, projectPackages, productionWorkOrders] =
    await Promise.all([
      store.getSnapshot(workspaceId),
      repository.list(workspaceId, 'audit_events'),
      repository.list(workspaceId, 'connector_jobs'),
      repository.list(workspaceId, 'connector_requests'),
      repository.list(workspaceId, 'ideas'),
      repository.list(workspaceId, 'project_initiation_packages'),
      repository.list(workspaceId, 'production_work_orders'),
    ]);

  return {
    ...snapshot,
    auditEvents,
    connectorJobs: mergeRowsByExistingRecordId(snapshot.connectorJobs, connectorJobs),
    connectorRequests: mergeRowsByExistingRecordId(snapshot.connectorRequests, connectorRequests),
    ideas,
    projectStatuses: {
      ...snapshot.projectStatuses,
      ...Object.fromEntries(projectPackages.map((projectPackage) => [projectPackage.ideaId, projectPackage.status])),
    },
    workOrderOverrides: {
      ...snapshot.workOrderOverrides,
      ...Object.fromEntries(productionWorkOrders.map((workOrder) => [workOrder.id, workOrder])),
    },
  };
};

const loadPostLaunchReviewSnapshot = async (
  repository: CognitiveOsResourceRepository,
  store: WorkspaceStore,
  workspaceId: string,
): Promise<CognitiveOsSnapshot> => {
  const [snapshot, connectorJobs, ideas, learningEntries, projectPackages, productionWorkOrders] = await Promise.all([
    store.getSnapshot(workspaceId),
    repository.list(workspaceId, 'connector_jobs'),
    repository.list(workspaceId, 'ideas'),
    repository.list(workspaceId, 'work_order_learning_entries'),
    repository.list(workspaceId, 'project_initiation_packages'),
    repository.list(workspaceId, 'production_work_orders'),
  ]);

  return {
    ...snapshot,
    connectorJobs: mergeRowsByExistingRecordId(snapshot.connectorJobs, connectorJobs),
    ideas,
    learningEntryOverrides: {
      ...snapshot.learningEntryOverrides,
      ...Object.fromEntries(learningEntries.map((entry) => [entry.id, entry])),
    },
    projectStatuses: {
      ...snapshot.projectStatuses,
      ...Object.fromEntries(projectPackages.map((projectPackage) => [projectPackage.ideaId, projectPackage.status])),
    },
    workOrderOverrides: {
      ...snapshot.workOrderOverrides,
      ...Object.fromEntries(productionWorkOrders.map((workOrder) => [workOrder.id, workOrder])),
    },
  };
};

const persistChannelInvitationResources = async ({
  repository,
  result,
  workspaceId,
}: {
  repository: CognitiveOsResourceRepository;
  result: ChannelParticipantMutationResult;
  workspaceId: string;
}) => {
  const batchId = `resource-batch-channel-invitation-${result.member.id}`;
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey: `resource-batch:channel-invitation:${workspaceId}:${result.member.id}`,
    operation: '邀请频道成员',
    startedAt: result.message.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-invitation-channel-${result.channel.id}`,
        'channels',
        result.channel,
        result.channel.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-invitation-member-${result.member.id}`,
        'channel_members',
        result.member,
        result.member.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-invitation-message-${result.message.id}`,
        'channel_messages',
        result.message,
        result.message.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-invitation-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelMessageResources = async ({
  auditEvent,
  message,
  repository,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  message: ChannelMessage;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-channel-message-${message.id}`,
    idempotencyKey: `resource-batch:channel-message:${workspaceId}:${message.id}`,
    operation: '发送频道消息',
    startedAt: message.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-message-${message.id}`,
        'channel_messages',
        message,
        message.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-message-audit-${auditEvent.id}`,
        'audit_events',
        auditEvent,
        auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelMessageReactionResources = async ({
  auditEvent,
  message,
  repository,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  message: ChannelMessage;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-channel-message-reaction-${message.id}`,
    idempotencyKey: `resource-batch:channel-message-reaction:${workspaceId}:${message.id}:${auditEvent.id}`,
    operation: '切换频道消息反应',
    startedAt: auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-message-reaction-${message.id}`,
        'channel_messages',
        message,
        message.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-message-reaction-audit-${auditEvent.id}`,
        'audit_events',
        auditEvent,
        auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelMessageUserFlagResources = async ({
  auditEvent,
  message,
  repository,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  message: ChannelMessage;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-channel-message-user-flag-${message.id}`,
    idempotencyKey: `resource-batch:channel-message-user-flag:${workspaceId}:${message.id}:${auditEvent.id}`,
    operation: '切换频道消息用户标记',
    startedAt: auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-message-user-flag-${message.id}`,
        'channel_messages',
        message,
        message.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-message-user-flag-audit-${auditEvent.id}`,
        'audit_events',
        auditEvent,
        auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelMessageEditResources = async ({
  auditEvent,
  message,
  repository,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  message: ChannelMessage;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-channel-message-edit-${message.id}`,
    idempotencyKey: `resource-batch:channel-message-edit:${workspaceId}:${message.id}:${auditEvent.id}`,
    operation: '编辑频道消息',
    startedAt: auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-message-edit-${message.id}`,
        'channel_messages',
        message,
        message.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-message-edit-audit-${auditEvent.id}`,
        'audit_events',
        auditEvent,
        auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelMessageDeleteResources = async ({
  auditEvent,
  message,
  repository,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  message: ChannelMessage;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-channel-message-delete-${message.id}`,
    idempotencyKey: `resource-batch:channel-message-delete:${workspaceId}:${message.id}:${auditEvent.id}`,
    operation: '删除频道消息',
    startedAt: auditEvent.createdAt,
    steps: [
      createDeleteResourceMutationStep(
        `delete-channel-message-${message.id}`,
        'channel_messages',
        message.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-message-delete-audit-${auditEvent.id}`,
        'audit_events',
        auditEvent,
        auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelWorkflowIdeaCommandResources = async ({
  idempotencyKey,
  messageAuditEvent,
  message,
  repository,
  result,
  snapshot,
  workspaceId,
}: {
  idempotencyKey: string;
  messageAuditEvent: AuditEvent;
  message: ChannelMessage;
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyChannelIdeaCandidateReview>;
  snapshot: CognitiveOsSnapshot;
  workspaceId: string;
}) => {
  const previousIdeasById = new Map(snapshot.ideas.map((idea) => [idea.id, idea]));
  const previousKnowledgeCandidatesById = new Map(
    snapshot.knowledgeCandidates.map((candidate) => [candidate.id, candidate]),
  );
  const changedIdeas = result.patch.ideaRows.filter((idea) =>
    hasResourceChanged(previousIdeasById.get(idea.id), idea),
  );
  const changedKnowledgeCandidates = result.patch.knowledgeCandidates.filter((candidate) =>
    hasResourceChanged(previousKnowledgeCandidatesById.get(candidate.id), candidate),
  );
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-channel-workflow-idea-command-${message.id}`,
    idempotencyKey,
    operation: '频道命令生成 Idea',
    startedAt: message.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-workflow-idea-command-message-${message.id}`,
        'channel_messages',
        message,
        message.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-workflow-idea-command-message-audit-${messageAuditEvent.id}`,
        'audit_events',
        messageAuditEvent,
        messageAuditEvent.id,
      ),
      ...changedIdeas.map((idea) =>
        createUpsertResourceMutationStep(
          `upsert-channel-workflow-idea-command-idea-${idea.id}`,
          'ideas',
          idea,
          idea.id,
        ),
      ),
      ...changedKnowledgeCandidates.map((candidate) =>
        createUpsertResourceMutationStep(
          `upsert-channel-workflow-idea-command-knowledge-${candidate.id}`,
          'knowledge_candidates',
          candidate,
          candidate.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-workflow-idea-command-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelWorkflowResearchCommandResources = async ({
  actionId,
  idempotencyKey,
  messageAuditEvent,
  message,
  repository,
  result,
  workspaceId,
}: {
  actionId: string;
  idempotencyKey: string;
  messageAuditEvent: AuditEvent;
  message: ChannelMessage;
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyResearchPlaybookTaskActionQueue>;
  workspaceId: string;
}) => {
  const action = result.patch.actions.find((item) => item.id === actionId);

  if (!action) {
    throw new Error(`Research playbook task action ${actionId} was not found in command result.`);
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-channel-workflow-research-command-${message.id}`,
    idempotencyKey,
    operation: '频道命令发起 Playbook 调研',
    startedAt: message.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-workflow-research-command-message-${message.id}`,
        'channel_messages',
        message,
        message.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-workflow-research-command-message-audit-${messageAuditEvent.id}`,
        'audit_events',
        messageAuditEvent,
        messageAuditEvent.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-workflow-research-command-action-${action.id}`,
        'actions',
        action,
        action.id,
      ),
      ...result.outboxItems.map((item) =>
        createUpsertResourceMutationStep(
          `upsert-channel-workflow-research-command-outbox-${item.id}`,
          'workflow_outbox_items',
          item,
          item.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-workflow-research-command-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelWorkflowArtifactCommandResources = async ({
  auditEvents,
  blocks = [],
  commandId,
  discussions = [],
  idempotencyKey,
  items = [],
  messageAuditEvent,
  message,
  repository,
  signals = [],
  workspaceId,
}: {
  auditEvents: AuditEvent[];
  blocks?: ChannelCanvasBlock[];
  commandId: ChannelWorkflowCommandId;
  discussions?: ChannelDiscussion[];
  idempotencyKey: string;
  items?: ChannelListItem[];
  messageAuditEvent: AuditEvent;
  message: ChannelMessage;
  repository: CognitiveOsResourceRepository;
  signals?: Signal[];
  workspaceId: string;
}) => {
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-channel-workflow-${commandId}-command-${message.id}`,
    idempotencyKey,
    operation: `频道命令执行 ${commandId}`,
    startedAt: message.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-workflow-${commandId}-command-message-${message.id}`,
        'channel_messages',
        message,
        message.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-workflow-${commandId}-command-message-audit-${messageAuditEvent.id}`,
        'audit_events',
        messageAuditEvent,
        messageAuditEvent.id,
      ),
      ...signals.map((signal) =>
        createUpsertResourceMutationStep(
          `upsert-channel-workflow-${commandId}-command-signal-${signal.id}`,
          'signals',
          signal,
          signal.id,
        ),
      ),
      ...discussions.map((discussion) =>
        createUpsertResourceMutationStep(
          `upsert-channel-workflow-${commandId}-command-discussion-${discussion.id}`,
          'channel_discussions',
          discussion,
          discussion.id,
        ),
      ),
      ...blocks.map((block) =>
        createUpsertResourceMutationStep(
          `upsert-channel-workflow-${commandId}-command-canvas-block-${block.id}`,
          'channel_canvas_blocks',
          block,
          block.id,
        ),
      ),
      ...items.map((item) =>
        createUpsertResourceMutationStep(
          `upsert-channel-workflow-${commandId}-command-list-item-${item.id}`,
          'channel_list_items',
          item,
          item.id,
        ),
      ),
      ...auditEvents.map((auditEvent) =>
        createUpsertResourceMutationStep(
          `upsert-channel-workflow-${commandId}-command-audit-${auditEvent.id}`,
          'audit_events',
          auditEvent,
          auditEvent.id,
        ),
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelThreadResources = async ({
  auditEvent,
  idempotencyKey,
  repository,
  thread,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  idempotencyKey: string;
  repository: CognitiveOsResourceRepository;
  thread: ChannelThread;
  workspaceId: string;
}) => {
  const batchId = `resource-batch-channel-thread-${thread.id}`;
  const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(repository, workspaceId, idempotencyKey);

  if (existingReceipt) {
    return {
      idempotentReplay: true,
      receipt: await recordResourceMutationReceiptReplay({
        batchId,
        now: auditEvent.createdAt,
        repository,
        receipt: existingReceipt,
        workspaceId,
      }),
    };
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey,
    operation: '创建频道线程',
    startedAt: thread.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-thread-${thread.id}`,
        'channel_threads',
        thread,
        thread.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-thread-audit-${auditEvent.id}`,
        'audit_events',
        auditEvent,
        auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return { receipt };
};

const persistChannelThreadStateResources = async ({
  auditEvent,
  batchAction,
  operation,
  repository,
  thread,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  batchAction: string;
  operation: string;
  repository: CognitiveOsResourceRepository;
  thread: ChannelThread;
  workspaceId: string;
}) => {
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-channel-thread-${batchAction}-${thread.id}`,
    idempotencyKey: `resource-batch:channel-thread-${batchAction}:${workspaceId}:${thread.id}:${auditEvent.id}`,
    operation,
    startedAt: auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-thread-${batchAction}-${thread.id}`,
        'channel_threads',
        thread,
        thread.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-thread-${batchAction}-audit-${auditEvent.id}`,
        'audit_events',
        auditEvent,
        auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelDiscussionResources = async ({
  auditEvent,
  discussion,
  idempotencyKey,
  repository,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  discussion: ChannelDiscussion;
  idempotencyKey: string;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const batchId = `resource-batch-channel-discussion-${discussion.id}`;
  const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(repository, workspaceId, idempotencyKey);

  if (existingReceipt) {
    return {
      idempotentReplay: true,
      receipt: await recordResourceMutationReceiptReplay({
        batchId,
        now: auditEvent.createdAt,
        repository,
        receipt: existingReceipt,
        workspaceId,
      }),
    };
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey,
    operation: '创建频道讨论',
    startedAt: discussion.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-discussion-${discussion.id}`,
        'channel_discussions',
        discussion,
        discussion.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-discussion-audit-${auditEvent.id}`,
        'audit_events',
        auditEvent,
        auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return { receipt };
};

const persistChannelPinnedItemResources = async ({
  auditEvent,
  idempotencyKey,
  pinnedItem,
  repository,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  idempotencyKey: string;
  pinnedItem: ChannelPinnedItem;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const batchId = `resource-batch-channel-pinned-item-${pinnedItem.id}`;
  const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(repository, workspaceId, idempotencyKey);

  if (existingReceipt) {
    return {
      idempotentReplay: true,
      receipt: await recordResourceMutationReceiptReplay({
        batchId,
        now: auditEvent.createdAt,
        repository,
        receipt: existingReceipt,
        workspaceId,
      }),
    };
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey,
    operation: '置顶频道项目',
    startedAt: pinnedItem.pinnedAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-pinned-item-${pinnedItem.id}`,
        'channel_pinned_items',
        pinnedItem,
        pinnedItem.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-pinned-item-audit-${auditEvent.id}`,
        'audit_events',
        auditEvent,
        auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return { receipt };
};

const persistChannelListItemCreationResources = async ({
  idempotencyKey,
  repository,
  result,
  workspaceId,
}: {
  idempotencyKey: string;
  repository: CognitiveOsResourceRepository;
  result: ChannelListItemCreationResult;
  workspaceId: string;
}) => {
  const batchId = `resource-batch-channel-list-item-${result.item.id}`;
  const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(repository, workspaceId, idempotencyKey);

  if (existingReceipt) {
    return {
      idempotentReplay: true,
      receipt: await recordResourceMutationReceiptReplay({
        batchId,
        now: result.item.updatedAt,
        repository,
        receipt: existingReceipt,
        workspaceId,
      }),
    };
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey,
    operation: '创建频道工作表条目',
    startedAt: result.item.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-list-item-${result.item.id}`,
        'channel_list_items',
        result.item,
        result.item.id,
      ),
      ...(result.auditEvent
        ? [
            createUpsertResourceMutationStep(
              `upsert-channel-list-item-audit-${result.auditEvent.id}`,
              'audit_events',
              result.auditEvent,
              result.auditEvent.id,
            ),
          ]
        : []),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return { receipt };
};

const persistChannelListItemUpdateResources = async ({
  auditEvent,
  idempotencyKey,
  item,
  repository,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  idempotencyKey: string;
  item: ChannelListItem;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const batchId = `resource-batch-channel-list-item-update-${item.id}-${compactResourceBatchId(idempotencyKey)}`;
  const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(repository, workspaceId, idempotencyKey);

  if (existingReceipt) {
    return {
      idempotentReplay: true,
      receipt: await recordResourceMutationReceiptReplay({
        batchId,
        now: item.updatedAt,
        repository,
        receipt: existingReceipt,
        workspaceId,
      }),
    };
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey,
    operation: '更新频道工作表条目',
    startedAt: item.updatedAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-list-item-update-${item.id}`,
        'channel_list_items',
        item,
        item.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-list-item-update-audit-${auditEvent.id}`,
        'audit_events',
        auditEvent,
        auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return { receipt };
};

const persistChannelCanvasBlockCreationResources = async ({
  idempotencyKey,
  repository,
  result,
  workspaceId,
}: {
  idempotencyKey: string;
  repository: CognitiveOsResourceRepository;
  result: ChannelCanvasBlockCreationResult;
  workspaceId: string;
}) => {
  const batchId = `resource-batch-channel-canvas-block-${result.block.id}`;
  const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(repository, workspaceId, idempotencyKey);

  if (existingReceipt) {
    return {
      idempotentReplay: true,
      receipt: await recordResourceMutationReceiptReplay({
        batchId,
        now: result.block.updatedAt,
        repository,
        receipt: existingReceipt,
        workspaceId,
      }),
    };
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey,
    operation: '创建频道文档内容块',
    startedAt: result.block.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-canvas-block-${result.block.id}`,
        'channel_canvas_blocks',
        result.block,
        result.block.id,
      ),
      ...(result.auditEvent
        ? [
            createUpsertResourceMutationStep(
              `upsert-channel-canvas-block-audit-${result.auditEvent.id}`,
              'audit_events',
              result.auditEvent,
              result.auditEvent.id,
            ),
          ]
        : []),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return { receipt };
};

const persistChannelHuddleNoteResources = async ({
  auditEvent,
  note,
  repository,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  note: ChannelHuddleNote;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-channel-huddle-note-${note.id}`,
    idempotencyKey: `resource-batch:channel-huddle-note:${workspaceId}:${note.id}:${auditEvent.id}`,
    operation: '创建频道 Huddle 会议记录',
    startedAt: note.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-huddle-note-${note.id}`,
        'channel_huddle_notes',
        note,
        note.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-huddle-note-audit-${auditEvent.id}`,
        'audit_events',
        auditEvent,
        auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelHuddleListItemResources = async ({
  auditEvent,
  items,
  note,
  repository,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  items: ChannelListItem[];
  note: ChannelHuddleNote;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-channel-huddle-list-items-${note.id}`,
    idempotencyKey: `resource-batch:channel-huddle-list-items:${workspaceId}:${note.id}:${auditEvent.id}`,
    operation: 'Huddle 会议记录生成频道 List 项',
    startedAt: auditEvent.createdAt,
    steps: [
      ...items.map((item) =>
        createUpsertResourceMutationStep(
          `upsert-channel-huddle-list-item-${item.id}`,
          'channel_list_items',
          item,
          item.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-huddle-list-item-note-${note.id}`,
        'channel_huddle_notes',
        note,
        note.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-huddle-list-item-audit-${auditEvent.id}`,
        'audit_events',
        auditEvent,
        auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelHuddleOpportunityDraftResources = async ({
  auditEvent,
  note,
  opportunities,
  repository,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  note: ChannelHuddleNote;
  opportunities: Opportunity[];
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-channel-huddle-opportunity-drafts-${note.id}`,
    idempotencyKey: `resource-batch:channel-huddle-opportunity-drafts:${workspaceId}:${note.id}:${auditEvent.id}`,
    operation: 'Huddle 会议记录生成机会草稿',
    startedAt: auditEvent.createdAt,
    steps: [
      ...opportunities.map((opportunity) =>
        createUpsertResourceMutationStep(
          `upsert-channel-huddle-opportunity-draft-${opportunity.id}`,
          'opportunities',
          opportunity,
          opportunity.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-huddle-opportunity-draft-note-${note.id}`,
        'channel_huddle_notes',
        note,
        note.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-huddle-opportunity-draft-audit-${auditEvent.id}`,
        'audit_events',
        auditEvent,
        auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistDailyCognitiveDiffResources = async ({
  auditEvent,
  diff,
  repository,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  diff: CognitiveDiff;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-daily-cognitive-diff-${diff.id}`,
    idempotencyKey: `resource-batch:daily-cognitive-diff:${workspaceId}:${diff.id}`,
    operation: '生成频道每日认知变化',
    startedAt: auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-daily-cognitive-diff-${diff.id}`,
        'cognitive_diffs',
        diff,
        diff.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-daily-cognitive-diff-audit-${auditEvent.id}`,
        'audit_events',
        auditEvent,
        auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelAiRoleAdditionResources = async ({
  repository,
  result,
  workspaceId,
}: {
  repository: CognitiveOsResourceRepository;
  result: ChannelParticipantMutationResult;
  workspaceId: string;
}) => {
  const batchId = `resource-batch-channel-ai-role-${result.member.id}`;
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey: `resource-batch:channel-ai-role:${workspaceId}:${result.member.id}`,
    operation: '添加频道 AI 角色',
    startedAt: result.message.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-ai-role-channel-${result.channel.id}`,
        'channels',
        result.channel,
        result.channel.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-ai-role-member-${result.member.id}`,
        'channel_members',
        result.member,
        result.member.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-ai-role-message-${result.message.id}`,
        'channel_messages',
        result.message,
        result.message.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-ai-role-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelInvitationDecisionResources = async ({
  decision,
  repository,
  result,
  workspaceId,
}: {
  decision: 'accept' | 'reject' | 'revoke';
  repository: CognitiveOsResourceRepository;
  result: ChannelParticipantMutationResult;
  workspaceId: string;
}) => {
  const batchId = `resource-batch-channel-invitation-decision-${result.member.id}-${decision}`;
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey: `resource-batch:channel-invitation-decision:${workspaceId}:${result.member.id}:${decision}`,
    operation: '处理频道邀请决定',
    startedAt: result.message.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-invitation-decision-member-${result.member.id}`,
        'channel_members',
        result.member,
        result.member.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-invitation-decision-message-${result.message.id}`,
        'channel_messages',
        result.message,
        result.message.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-invitation-decision-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelMemberRoleUpdateResources = async ({
  repository,
  result,
  workspaceId,
}: {
  repository: CognitiveOsResourceRepository;
  result: ChannelParticipantMutationResult;
  workspaceId: string;
}) => {
  const batchTimestamp = compactResourceBatchId(result.message.createdAt);
  const batchId = `resource-batch-channel-member-role-${result.member.id}-${batchTimestamp}`;
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey: `resource-batch:channel-member-role:${workspaceId}:${result.member.id}:${result.message.id}`,
    operation: result.member.kind === 'ai' ? '调整频道 AI 角色' : '调整频道成员角色',
    startedAt: result.message.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-member-role-member-${result.member.id}`,
        'channel_members',
        result.member,
        result.member.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-member-role-message-${result.message.id}`,
        'channel_messages',
        result.message,
        result.message.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-member-role-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelMemberRemovalResources = async ({
  repository,
  result,
  workspaceId,
}: {
  repository: CognitiveOsResourceRepository;
  result: ChannelParticipantMutationResult;
  workspaceId: string;
}) => {
  const batchTimestamp = compactResourceBatchId(result.message.createdAt);
  const batchId = `resource-batch-channel-member-removal-${result.member.id}-${batchTimestamp}`;
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey: `resource-batch:channel-member-removal:${workspaceId}:${result.member.id}:${result.message.id}`,
    operation: '移出频道成员',
    startedAt: result.message.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-member-removal-channel-${result.channel.id}`,
        'channels',
        result.channel,
        result.channel.id,
      ),
      createDeleteResourceMutationStep(
        `delete-channel-member-removal-member-${result.member.id}`,
        'channel_members',
        result.member.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-member-removal-message-${result.message.id}`,
        'channel_messages',
        result.message,
        result.message.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-member-removal-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistGovernanceApprovalRequestResources = async ({
  outboxItem,
  repository,
  workspaceId,
}: {
  outboxItem: WorkflowOutboxItem;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const batchId = `resource-batch-governance-approval-request-${outboxItem.id}`;
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey: `resource-batch:governance-approval-request:${workspaceId}:${outboxItem.idempotencyKey}`,
    operation: '创建频道治理审批请求',
    startedAt: outboxItem.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-governance-approval-request-outbox-${outboxItem.id}`,
        'workflow_outbox_items',
        outboxItem,
        outboxItem.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistExternalScannerResultResources = async ({
  scanRun,
  source,
  updatedJob,
  updatedSource,
  repository,
  workspaceId,
}: {
  scanRun: ExternalInformationScanRun;
  source: ExternalInformationSource;
  updatedJob?: ExternalScannerJob;
  updatedSource: ExternalInformationSource;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-external-scanner-result-${scanRun.id}`,
    idempotencyKey: `resource-batch:external-scanner-result:${workspaceId}:${scanRun.idempotencyKey}`,
    operation: '接收外部扫描结果',
    startedAt: scanRun.receivedAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-external-scanner-source-${source.id}`,
        'external_information_sources',
        updatedSource,
        source.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-external-scanner-run-${scanRun.id}`,
        'external_information_scan_runs',
        scanRun,
        scanRun.id,
      ),
      ...(updatedJob
        ? [
            createUpsertResourceMutationStep(
              `upsert-external-scanner-job-${updatedJob.id}`,
              'external_scanner_jobs',
              updatedJob,
              updatedJob.id,
            ),
          ]
        : []),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistActionDecisionResources = async ({
  actionId,
  decision,
  repository,
  result,
  workspaceId,
}: {
  actionId: string;
  decision: 'approve' | 'reject';
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyActionDecision>;
  workspaceId: string;
}) => {
  const action = result.patch.actions.find((item) => item.id === actionId);

  if (!action) {
    throw new Error(`Action ${actionId} was not found in action decision result.`);
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-action-decision-${actionId}-${decision}`,
    idempotencyKey: `resource-batch:action-decision:${workspaceId}:${actionId}:${decision}`,
    operation: decision === 'approve' ? '批准高风险行动' : '驳回高风险行动',
    startedAt: result.auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-action-decision-action-${action.id}`,
        'actions',
        action,
        action.id,
      ),
      ...result.outboxItems.map((item) =>
        createUpsertResourceMutationStep(
          `upsert-action-decision-outbox-${item.id}`,
          'workflow_outbox_items',
          item,
          item.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-action-decision-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistApprovedActionIdeaPromotionResources = async ({
  actionId,
  repository,
  result,
  workspaceId,
}: {
  actionId: string;
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyApprovedActionIdeaPromotion>;
  workspaceId: string;
}) => {
  const action = result.patch.actions.find((item) => item.id === actionId);
  const idea = result.patch.ideaRows.find((item) => item.id === result.auditEvent.targetId);
  const knowledgeCandidate = idea
    ? result.patch.knowledgeCandidates.find((item) => item.id === `kc-${idea.id}`)
    : undefined;

  if (!action || !idea || !knowledgeCandidate) {
    throw new Error(`Approved action ${actionId} did not produce a complete Idea promotion result.`);
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-action-idea-promotion-${actionId}`,
    idempotencyKey: `resource-batch:action-idea-promotion:${workspaceId}:${actionId}`,
    operation: '将已批准行动升级为 Idea',
    startedAt: result.auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-action-idea-promotion-action-${action.id}`,
        'actions',
        action,
        action.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-action-idea-promotion-idea-${idea.id}`,
        'ideas',
        idea,
        idea.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-action-idea-promotion-knowledge-candidate-${knowledgeCandidate.id}`,
        'knowledge_candidates',
        knowledgeCandidate,
        knowledgeCandidate.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-action-idea-promotion-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistValidationExperimentActionQueueResources = async ({
  actionId,
  repository,
  result,
  workspaceId,
}: {
  actionId: string;
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyValidationExperimentActionQueue>;
  workspaceId: string;
}) => {
  const action = result.patch.actions.find((item) => item.id === actionId);

  if (!action) {
    throw new Error(`Validation experiment action ${actionId} was not found in queue result.`);
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-validation-experiment-action-${actionId}`,
    idempotencyKey: toValidationExperimentActionResourceBatchIdempotencyKey(workspaceId, actionId),
    operation: '推进验证实验到行动队列',
    startedAt: result.auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-validation-experiment-action-${action.id}`,
        'actions',
        action,
        action.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-validation-experiment-action-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const toValidationExperimentActionResourceBatchIdempotencyKey = (workspaceId: string, actionId: string) =>
  `resource-batch:validation-experiment-action:${workspaceId}:${actionId}`;

const persistResearchPlaybookTaskActionQueueResources = async ({
  actionId,
  repository,
  result,
  workspaceId,
}: {
  actionId: string;
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyResearchPlaybookTaskActionQueue>;
  workspaceId: string;
}) => {
  const action = result.patch.actions.find((item) => item.id === actionId);

  if (!action) {
    throw new Error(`Research playbook task action ${actionId} was not found in queue result.`);
  }

  const taskId = action.origin?.researchTaskId ?? actionId.replace(/^action-/, '');
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-research-playbook-task-action-${taskId}`,
    idempotencyKey: toResearchPlaybookTaskActionResourceBatchIdempotencyKey(workspaceId, actionId),
    operation: '推进 Playbook 调研任务到行动队列',
    startedAt: result.auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-research-playbook-task-action-${action.id}`,
        'actions',
        action,
        action.id,
      ),
      ...result.outboxItems.map((item) =>
        createUpsertResourceMutationStep(
          `upsert-research-playbook-task-action-outbox-${item.id}`,
          'workflow_outbox_items',
          item,
          item.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-research-playbook-task-action-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const toResearchPlaybookTaskActionResourceBatchIdempotencyKey = (workspaceId: string, actionId: string) =>
  `resource-batch:research-playbook-task-action:${workspaceId}:${actionId}`;

const persistIdeaOwnerAssignmentResources = async ({
  ideaId,
  ownerMemberId,
  repository,
  result,
  workspaceId,
}: {
  ideaId: string;
  ownerMemberId: string;
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyIdeaOwnerAssignment>;
  workspaceId: string;
}) => {
  const idea = result.patch.ideaRows.find((item) => item.id === ideaId);

  if (!idea) {
    throw new Error(`Idea ${ideaId} was not found in owner assignment result.`);
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-idea-owner-assignment-${ideaId}-${ownerMemberId}`,
    idempotencyKey: `resource-batch:idea-owner-assignment:${workspaceId}:${ideaId}:${ownerMemberId}`,
    operation: '指派 Idea Owner',
    startedAt: result.auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-idea-owner-assignment-idea-${idea.id}`,
        'ideas',
        idea,
        idea.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-idea-owner-assignment-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistAgentRuntimeResources = async ({
  repository,
  result,
  snapshot,
  workspaceId,
}: {
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof runCognitiveOsAgentRuntimeTask>;
  snapshot: CognitiveOsSnapshot;
  workspaceId: string;
}) => {
  const previousIdeasById = new Map(snapshot.ideas.map((idea) => [idea.id, idea]));
  const changedIdeas = result.snapshot.ideas.filter((idea) =>
    hasResourceChanged(previousIdeasById.get(idea.id), idea),
  );
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-agent-runtime-${result.agentRun.id}`,
    idempotencyKey: `resource-batch:agent-runtime:${workspaceId}:${result.agentRun.id}`,
    operation: '运行 AI Agent 任务',
    startedAt: result.agentRun.startedAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-agent-runtime-run-${result.agentRun.id}`,
        'agent_runtime_runs',
        result.agentRun,
        result.agentRun.id,
      ),
      ...result.createdMessages.map((message) =>
        createUpsertResourceMutationStep(
          `upsert-agent-runtime-message-${message.id}`,
          'channel_messages',
          message,
          message.id,
        ),
      ),
      ...changedIdeas.map((idea) =>
        createUpsertResourceMutationStep(
          `upsert-agent-runtime-idea-${idea.id}`,
          'ideas',
          idea,
          idea.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-agent-runtime-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelKnowledgePacketReviewResources = async ({
  decision,
  packet,
  repository,
  result,
  workspaceId,
}: {
  decision: 'approve' | 'reject';
  packet: ChannelKnowledgePacket;
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyChannelKnowledgePacketReview>;
  workspaceId: string;
}) => {
  const reviewedPacket = {
    ...packet,
    reviewStatus: result.patch.channelKnowledgePacketStatuses[packet.id] ?? packet.reviewStatus,
    ...(decision === 'approve' ? { approvedAt: packet.approvedAt ?? result.auditEvent.createdAt } : {}),
  };
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-channel-knowledge-packet-review-${packet.id}-${decision}`,
    idempotencyKey: `resource-batch:channel-knowledge-packet-review:${workspaceId}:${packet.id}:${decision}`,
    operation: decision === 'approve' ? '批准频道知识包同步' : '驳回频道知识包同步',
    startedAt: result.auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-channel-knowledge-packet-review-packet-${packet.id}`,
        'channel_knowledge_packets',
        reviewedPacket,
        packet.id,
      ),
      ...result.outboxItems.map((item) =>
        createUpsertResourceMutationStep(
          `upsert-channel-knowledge-packet-review-outbox-${item.id}`,
          'workflow_outbox_items',
          item,
          item.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-knowledge-packet-review-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistChannelIdeaCandidateReviewResources = async ({
  candidateId,
  decision,
  repository,
  result,
  snapshot,
  workspaceId,
}: {
  candidateId: string;
  decision: 'accept' | 'reject';
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyChannelIdeaCandidateReview>;
  snapshot: CognitiveOsSnapshot;
  workspaceId: string;
}) => {
  const previousIdeasById = new Map(snapshot.ideas.map((idea) => [idea.id, idea]));
  const previousKnowledgeCandidatesById = new Map(
    snapshot.knowledgeCandidates.map((candidate) => [candidate.id, candidate]),
  );
  const changedIdeas = result.patch.ideaRows.filter((idea) =>
    hasResourceChanged(previousIdeasById.get(idea.id), idea),
  );
  const changedKnowledgeCandidates = result.patch.knowledgeCandidates.filter((candidate) =>
    hasResourceChanged(previousKnowledgeCandidatesById.get(candidate.id), candidate),
  );
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-channel-idea-candidate-review-${candidateId}-${decision}`,
    idempotencyKey: `resource-batch:channel-idea-candidate-review:${workspaceId}:${candidateId}:${decision}`,
    operation: decision === 'accept' ? '确认频道 Idea 候选' : '驳回频道 Idea 候选',
    startedAt: result.auditEvent.createdAt,
    steps: [
      ...changedIdeas.map((idea) =>
        createUpsertResourceMutationStep(
          `upsert-channel-idea-candidate-review-idea-${idea.id}`,
          'ideas',
          idea,
          idea.id,
        ),
      ),
      ...changedKnowledgeCandidates.map((candidate) =>
        createUpsertResourceMutationStep(
          `upsert-channel-idea-candidate-review-knowledge-${candidate.id}`,
          'knowledge_candidates',
          candidate,
          candidate.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-channel-idea-candidate-review-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistIdeaResearchCompletionResources = async ({
  dossierId,
  ideaId,
  repository,
  result,
  workspaceId,
}: {
  dossierId: string;
  ideaId: string;
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyIdeaResearchCompletion>;
  workspaceId: string;
}) => {
  const idea = result.patch.ideaRows.find((item) => item.id === ideaId);

  if (!idea) {
    throw new Error(`Idea ${ideaId} was not found in research completion result.`);
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-idea-research-complete-${dossierId}`,
    idempotencyKey: `resource-batch:idea-research-complete:${workspaceId}:${dossierId}`,
    operation: '完成 Idea 可行性调研',
    startedAt: result.auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-idea-research-complete-idea-${idea.id}`,
        'ideas',
        idea,
        idea.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-idea-research-complete-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const toAgentResearchArtifactAcceptanceResourceBatchIdempotencyKey = (
  workspaceId: string,
  ideaId: string,
  artifactId: string,
) => `resource-batch:agent-research-artifact-acceptance:${workspaceId}:${ideaId}:${artifactId}`;

const persistAgentResearchArtifactAcceptanceResources = async ({
  artifactId,
  ideaId,
  repository,
  result,
  workspaceId,
}: {
  artifactId: string;
  ideaId: string;
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyAgentResearchArtifactAcceptance>;
  workspaceId: string;
}) => {
  const idea = result.patch.ideaRows.find((item) => item.id === ideaId);

  if (!idea) {
    throw new Error(`Idea ${ideaId} was not found in Agent research artifact acceptance result.`);
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-agent-research-artifact-acceptance-${artifactId}`,
    idempotencyKey: toAgentResearchArtifactAcceptanceResourceBatchIdempotencyKey(workspaceId, ideaId, artifactId),
    operation: '采纳 Agent 调研产物',
    startedAt: result.auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-agent-research-artifact-acceptance-idea-${idea.id}`,
        'ideas',
        idea,
        idea.id,
      ),
      createUpsertResourceMutationStep(
        `upsert-agent-research-artifact-acceptance-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistProjectPackageCommandResources = async ({
  command,
  ideaId,
  projectPackage,
  repository,
  result,
  targetSystem,
  workspaceId,
}: {
  command: 'approve' | 'submit';
  ideaId: string;
  projectPackage: ProjectInitiationPackage;
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyProjectPackageApproval> | ReturnType<typeof applyProjectPackageSubmission>;
  targetSystem?: ProjectManagementTargetSystem;
  workspaceId: string;
}) => {
  const idea = result.patch.ideaRows.find((item) => item.id === ideaId);

  if (!idea) {
    throw new Error(`Idea ${ideaId} was not found in project package command result.`);
  }

  const updatedProjectPackage: ProjectInitiationPackage = {
    ...projectPackage,
    status: result.patch.projectStatuses[ideaId] ?? projectPackage.status,
  };
  const commandSuffix =
    command === 'approve'
      ? `project-approve-${projectPackage.packageId}-${targetSystem ?? 'generic'}`
      : `project-submit-${projectPackage.packageId}`;
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-${commandSuffix}`,
    idempotencyKey: `resource-batch:${commandSuffix}:${workspaceId}`,
    operation: command === 'approve' ? '批准立项包并创建交接任务' : '提交立项包审批',
    startedAt: result.auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-${commandSuffix}-package-${projectPackage.packageId}`,
        'project_initiation_packages',
        updatedProjectPackage,
        projectPackage.packageId,
      ),
      createUpsertResourceMutationStep(
        `upsert-${commandSuffix}-idea-${idea.id}`,
        'ideas',
        idea,
        idea.id,
      ),
      ...result.outboxItems.map((item) =>
        createUpsertResourceMutationStep(
          `upsert-${commandSuffix}-outbox-${item.id}`,
          'workflow_outbox_items',
          item,
          item.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-${commandSuffix}-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistProductionWorkOrderTransitionResources = async ({
  repository,
  result,
  transition,
  workOrderId,
  workspaceId,
}: {
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyProductionWorkOrderTransition>;
  transition: ProductionWorkOrderTransition;
  workOrderId: string;
  workspaceId: string;
}) => {
  const workOrder = result.patch.workOrderOverrides[workOrderId];

  if (!workOrder) {
    throw new Error(`Work order ${workOrderId} was not found in transition result.`);
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-work-order-transition-${workOrderId}-${transition}`,
    idempotencyKey: `resource-batch:work-order-transition:${workspaceId}:${workOrderId}:${transition}`,
    operation: '流转生产工单状态',
    startedAt: result.auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-work-order-transition-work-order-${workOrder.id}`,
        'production_work_orders',
        workOrder,
        workOrder.id,
      ),
      ...result.outboxItems.map((item) =>
        createUpsertResourceMutationStep(
          `upsert-work-order-transition-outbox-${item.id}`,
          'workflow_outbox_items',
          item,
          item.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-work-order-transition-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistWorkOrderLearningSyncResources = async ({
  learningEntryId,
  repository,
  result,
  workspaceId,
}: {
  learningEntryId: string;
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyWorkOrderLearningSync>;
  workspaceId: string;
}) => {
  const learningEntry = result.patch.learningEntryOverrides[learningEntryId];

  if (!learningEntry) {
    throw new Error(`Learning entry ${learningEntryId} was not found in sync result.`);
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-learning-sync-${learningEntryId}`,
    idempotencyKey: `resource-batch:learning-sync:${workspaceId}:${learningEntryId}`,
    operation: '同步工单复盘知识',
    startedAt: result.auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-learning-sync-entry-${learningEntry.id}`,
        'work_order_learning_entries',
        learningEntry,
        learningEntry.id,
      ),
      ...result.outboxItems.map((item) =>
        createUpsertResourceMutationStep(
          `upsert-learning-sync-outbox-${item.id}`,
          'workflow_outbox_items',
          item,
          item.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-learning-sync-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistLearningImpactResources = async ({
  repository,
  result,
  reviewId,
  workspaceId,
}: {
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyLearningLoopImpact>;
  reviewId: string;
  workspaceId: string;
}) => {
  const impactSignals = result.patch.signalRows.filter((signal) => signal.sourceRef.id === reviewId);
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-learning-impact-${reviewId}`,
    idempotencyKey: `resource-batch:learning-impact:${workspaceId}:${reviewId}`,
    operation: '应用复盘影响到机会生命周期',
    startedAt: result.auditEvent.createdAt,
    steps: [
      ...result.patch.ideaRows.map((idea) =>
        createUpsertResourceMutationStep(`upsert-learning-impact-idea-${idea.id}`, 'ideas', idea, idea.id),
      ),
      ...result.patch.opportunityRows.map((opportunity) =>
        createUpsertResourceMutationStep(
          `upsert-learning-impact-opportunity-${opportunity.id}`,
          'opportunities',
          opportunity,
          opportunity.id,
        ),
      ),
      ...impactSignals.map((signal) =>
        createUpsertResourceMutationStep(`upsert-learning-impact-signal-${signal.id}`, 'signals', signal, signal.id),
      ),
      createUpsertResourceMutationStep(
        `upsert-learning-impact-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistReviewKnowledgeIntakeSyncResources = async ({
  repository,
  result,
  workspaceId,
}: {
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyReviewKnowledgeIntakeSync>;
  workspaceId: string;
}) => {
  const interactionRecord = result.patch.knowledgeInteractionRecords.find(
    (record) => record.id === result.auditEvent.targetId,
  );

  if (!interactionRecord) {
    throw new Error(`Knowledge interaction ${result.auditEvent.targetId} was not found in sync result.`);
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-review-knowledge-intake-sync-${interactionRecord.id}`,
    idempotencyKey: `resource-batch:review-knowledge-intake-sync:${workspaceId}:${interactionRecord.id}`,
    operation: '同步复盘知识包到知识平台',
    startedAt: result.auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-review-knowledge-intake-interaction-${interactionRecord.id}`,
        'knowledge_interaction_records',
        interactionRecord,
        interactionRecord.id,
      ),
      ...result.outboxItems.map((item) =>
        createUpsertResourceMutationStep(
          `upsert-review-knowledge-intake-outbox-${item.id}`,
          'workflow_outbox_items',
          item,
          item.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-review-knowledge-intake-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistKnowledgePlatformCallbackResources = async ({
  callbackId,
  extraAuditEvents = [],
  extraMessages = [],
  interactionId,
  repository,
  result,
  workspaceId,
}: {
  callbackId: string;
  extraAuditEvents?: AuditEvent[];
  extraMessages?: ChannelMessage[];
  interactionId: string;
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyKnowledgePlatformCallback>;
  workspaceId: string;
}) => {
  const interactionRecord = result.patch.knowledgeInteractionRecords.find((record) => record.id === interactionId);
  const callbackSignals = result.patch.signalRows.filter((signal) => signal.sourceRef.id === callbackId);
  const linkedOpportunities = result.patch.opportunityRows.filter((opportunity) =>
    opportunity.knowledgeInteractionIds.includes(interactionId),
  );

  if (!interactionRecord) {
    throw new Error(`Knowledge interaction ${interactionId} was not found in callback result.`);
  }

  const batchId = `resource-batch-knowledge-platform-callback-${callbackId}`;
  const idempotencyKey = `resource-batch:knowledge-platform-callback:${workspaceId}:${callbackId}`;
  const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(repository, workspaceId, idempotencyKey);

  if (existingReceipt) {
    return {
      receipt: await recordResourceMutationReceiptReplay({
        batchId,
        now: result.auditEvent.createdAt,
        repository,
        receipt: existingReceipt,
        workspaceId,
      }),
      idempotentReplay: true,
    };
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey,
    operation: '接收知识平台回调',
    startedAt: result.auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-knowledge-callback-interaction-${interactionRecord.id}`,
        'knowledge_interaction_records',
        interactionRecord,
        interactionRecord.id,
      ),
      ...callbackSignals.map((signal) =>
        createUpsertResourceMutationStep(
          `upsert-knowledge-callback-signal-${signal.id}`,
          'signals',
          signal,
          signal.id,
        ),
      ),
      ...linkedOpportunities.map((opportunity) =>
        createUpsertResourceMutationStep(
          `upsert-knowledge-callback-opportunity-${opportunity.id}`,
          'opportunities',
          opportunity,
          opportunity.id,
        ),
      ),
      ...extraMessages.map((message) =>
        createUpsertResourceMutationStep(
          `upsert-knowledge-callback-message-${message.id}`,
          'channel_messages',
          message,
          message.id,
        ),
      ),
      ...extraAuditEvents.map((event) =>
        createUpsertResourceMutationStep(
          `upsert-knowledge-callback-extra-audit-${event.id}`,
          'audit_events',
          event,
          event.id,
        ),
      ),
      ...result.outboxItems.map((item) =>
        createUpsertResourceMutationStep(
          `upsert-knowledge-callback-outbox-${item.id}`,
          'workflow_outbox_items',
          item,
          item.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-knowledge-callback-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return {
    receipt,
    idempotentReplay: false,
  };
};

const persistNexaosIntegrationResources = async ({
  agentRuns = [],
  auditEvents,
  batchId,
  idempotencyKey,
  messages = [],
  operation,
  outboxItems = [],
  repository,
  startedAt,
  workspaceId,
}: {
  agentRuns?: AgentRuntimeRun[];
  auditEvents: AuditEvent[];
  batchId: string;
  idempotencyKey: string;
  messages?: ChannelMessage[];
  operation: string;
  outboxItems?: WorkflowOutboxItem[];
  repository: CognitiveOsResourceRepository;
  startedAt: string;
  workspaceId: string;
}) => {
  const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(repository, workspaceId, idempotencyKey);

  if (existingReceipt) {
    return {
      receipt: await recordResourceMutationReceiptReplay({
        batchId,
        now: startedAt,
        repository,
        receipt: existingReceipt,
        workspaceId,
      }),
      idempotentReplay: true,
    };
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey,
    operation,
    startedAt,
    steps: [
      ...agentRuns.map((run) =>
        createUpsertResourceMutationStep(
          `upsert-nexaos-integration-agent-run-${run.id}`,
          'agent_runtime_runs',
          run,
          run.id,
        ),
      ),
      ...messages.map((message) =>
        createUpsertResourceMutationStep(
          `upsert-nexaos-integration-message-${message.id}`,
          'channel_messages',
          message,
          message.id,
        ),
      ),
      ...outboxItems.map((item) =>
        createUpsertResourceMutationStep(
          `upsert-nexaos-integration-outbox-${item.id}`,
          'workflow_outbox_items',
          item,
          item.id,
        ),
      ),
      ...auditEvents.map((event) =>
        createUpsertResourceMutationStep(
          `upsert-nexaos-integration-audit-${event.id}`,
          'audit_events',
          event,
          event.id,
        ),
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return {
    receipt,
    idempotentReplay: false,
  };
};

const persistConnectorJobRunResources = async ({
  connectorReceipt,
  repository,
  result,
  snapshot,
  workspaceId,
}: {
  connectorReceipt: ProjectManagementConnectorReceipt;
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyConnectorJobResultToSnapshot>;
  snapshot: CognitiveOsSnapshot;
  workspaceId: string;
}) => {
  const previousIdeasById = new Map(snapshot.ideas.map((idea) => [idea.id, idea]));
  const changedIdeas = result.snapshot.ideas.filter((idea) =>
    hasResourceChanged(previousIdeasById.get(idea.id), idea),
  );
  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: `resource-batch-connector-job-run-${result.job.id}`,
    idempotencyKey: [
      'resource-batch:connector-job-run',
      workspaceId,
      result.job.id,
      connectorReceipt.status,
      connectorReceipt.externalProjectId ?? connectorReceipt.errorCode ?? result.job.updatedAt,
    ].join(':'),
    operation:
      connectorReceipt.status === 'accepted'
        ? '记录项目管理 connector 成功回执'
        : '记录项目管理 connector 失败回执',
    startedAt: result.auditEvent.createdAt,
    steps: [
      createUpsertResourceMutationStep(
        `upsert-connector-job-run-job-${result.job.id}`,
        'connector_jobs',
        result.job,
        result.job.id,
      ),
      ...changedIdeas.map((idea) =>
        createUpsertResourceMutationStep(
          `upsert-connector-job-run-idea-${idea.id}`,
          'ideas',
          idea,
          idea.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-connector-job-run-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistProjectManagementStatusCallbackResources = async ({
  callback,
  repository,
  result,
  snapshot,
  workspaceId,
}: {
  callback: ProjectManagementStatusCallback;
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyProjectManagementStatusCallback>;
  snapshot: CognitiveOsSnapshot;
  workspaceId: string;
}) => {
  const previousConnectorJobsById = new Map(Object.values(snapshot.connectorJobs).map((job) => [job.id, job]));
  const previousIdeasById = new Map(snapshot.ideas.map((idea) => [idea.id, idea]));
  const previousWorkOrdersById = new Map(Object.values(snapshot.workOrderOverrides).map((workOrder) => [workOrder.id, workOrder]));
  const changedConnectorJobs = Object.values(result.patch.connectorJobs).filter((job) =>
    hasResourceChanged(previousConnectorJobsById.get(job.id), job),
  );
  const changedIdeas = result.patch.ideaRows.filter((idea) =>
    hasResourceChanged(previousIdeasById.get(idea.id), idea),
  );
  const changedWorkOrders = Object.values(result.patch.workOrderOverrides).filter((workOrder) =>
    hasResourceChanged(previousWorkOrdersById.get(workOrder.id), workOrder),
  );
  const batchId = `resource-batch-project-management-status-${callback.id}`;
  const idempotencyKey = `resource-batch:project-management-status:${workspaceId}:${callback.id}`;
  const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(repository, workspaceId, idempotencyKey);

  if (existingReceipt) {
    return {
      receipt: await recordResourceMutationReceiptReplay({
        batchId,
        now: callback.occurredAt,
        repository,
        receipt: existingReceipt,
        workspaceId,
      }),
      idempotentReplay: true,
    };
  }

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey,
    operation: '接收项目管理平台状态回写',
    startedAt: callback.occurredAt,
    steps: [
      ...changedConnectorJobs.map((job) =>
        createUpsertResourceMutationStep(
          `upsert-project-status-connector-job-${job.id}`,
          'connector_jobs',
          job,
          job.id,
        ),
      ),
      ...changedIdeas.map((idea) =>
        createUpsertResourceMutationStep(`upsert-project-status-idea-${idea.id}`, 'ideas', idea, idea.id),
      ),
      ...changedWorkOrders.map((workOrder) =>
        createUpsertResourceMutationStep(
          `upsert-project-status-work-order-${workOrder.id}`,
          'production_work_orders',
          workOrder,
          workOrder.id,
        ),
      ),
      createUpsertResourceMutationStep(
        `upsert-project-status-audit-${result.auditEvent.id}`,
        'audit_events',
        result.auditEvent,
        result.auditEvent.id,
      ),
    ],
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return {
    receipt,
    idempotentReplay: false,
  };
};

const persistGovernanceApprovalDecisionResources = async ({
  repository,
  result,
  snapshot,
  workspaceId,
}: {
  repository: CognitiveOsResourceRepository;
  result: ReturnType<typeof applyGovernanceApprovalDecision>;
  snapshot: CognitiveOsSnapshot;
  workspaceId: string;
}) => {
  const previousActionsById = new Map(snapshot.actions.map((action) => [action.id, action]));
  const previousChannelsById = new Map(snapshot.channels.map((channel) => [channel.id, channel]));
  const previousKnowledgeInteractionsById = new Map(
    snapshot.knowledgeInteractionRecords.map((record) => [record.id, record]),
  );
  const previousMembersById = new Map(snapshot.channelMembers.map((member) => [member.id, member]));
  const previousOutboxItemsById = new Map(snapshot.workflowOutboxItems.map((item) => [item.id, item]));
  const previousSignalsById = new Map(snapshot.signals.map((signal) => [signal.id, signal]));
  const channelId =
    typeof result.outboxItem.payload.channelId === 'string' ? result.outboxItem.payload.channelId : undefined;
  const changedChannel = channelId ? result.snapshot.channels.find((channel) => channel.id === channelId) : undefined;
  const changedActions = result.snapshot.actions.filter((action) => {
    const previous = previousActionsById.get(action.id);

    return !previous || hasResourceChanged(previous, action);
  });
  const changedMembers = result.snapshot.channelMembers.filter((member) => {
    const previous = previousMembersById.get(member.id);

    return !previous || hasResourceChanged(previous, member);
  });
  const changedKnowledgeInteractions = result.snapshot.knowledgeInteractionRecords.filter((record) => {
    const previous = previousKnowledgeInteractionsById.get(record.id);

    return !previous || hasResourceChanged(previous, record);
  });
  const changedOutboxItems = result.snapshot.workflowOutboxItems.filter((item) => {
    const previous = previousOutboxItemsById.get(item.id);

    return !previous || hasResourceChanged(previous, item);
  });
  const changedSignals = result.snapshot.signals.filter((signal) => {
    const previous = previousSignalsById.get(signal.id);

    return !previous || hasResourceChanged(previous, signal);
  });
  const batchId = `resource-batch-governance-approval-${result.outboxItem.id}`;
  const steps: BackendResourceMutationStep[] = [
    ...changedOutboxItems.map((item) =>
      createUpsertResourceMutationStep(
        `upsert-governance-approval-outbox-${item.id}`,
        'workflow_outbox_items',
        item,
        item.id,
      ),
    ),
    ...(changedChannel && hasResourceChanged(previousChannelsById.get(changedChannel.id), changedChannel)
      ? [
          createUpsertResourceMutationStep(
            `upsert-governance-approval-channel-${changedChannel.id}`,
            'channels',
            changedChannel,
            changedChannel.id,
          ),
        ]
      : []),
    ...changedActions.map((action) =>
      createUpsertResourceMutationStep(
        `upsert-governance-approval-action-${action.id}`,
        'actions',
        action,
        action.id,
      ),
    ),
    ...changedMembers.map((member) =>
      createUpsertResourceMutationStep(
        `upsert-governance-approval-member-${member.id}`,
        'channel_members',
        member,
        member.id,
      ),
    ),
    ...changedKnowledgeInteractions.map((record) =>
      createUpsertResourceMutationStep(
        `upsert-governance-approval-knowledge-interaction-${record.id}`,
        'knowledge_interaction_records',
        record,
        record.id,
      ),
    ),
    ...changedSignals.map((signal) =>
      createUpsertResourceMutationStep(
        `upsert-governance-approval-signal-${signal.id}`,
        'signals',
        signal,
        signal.id,
      ),
    ),
    ...(result.message
      ? [
          createUpsertResourceMutationStep(
            `upsert-governance-approval-message-${result.message.id}`,
            'channel_messages',
            result.message,
            result.message.id,
          ),
        ]
      : []),
    ...result.auditEvents.map((event) =>
      createUpsertResourceMutationStep(
        `upsert-governance-approval-audit-${event.id}`,
        'audit_events',
        event,
        event.id,
      ),
    ),
  ];

  const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(repository, workspaceId), {
    id: batchId,
    idempotencyKey: `resource-batch:governance-approval:${workspaceId}:${result.outboxItem.id}`,
    operation: '处理频道治理审批',
    startedAt:
      typeof result.outboxItem.payload.reviewedAt === 'string'
        ? result.outboxItem.payload.reviewedAt
        : result.outboxItem.updatedAt,
    steps,
  });

  await persistResourceMutationReceipt(repository, workspaceId, receipt);

  return receipt;
};

const persistResourceMutationReceipt = (
  repository: CognitiveOsResourceRepository,
  workspaceId: string,
  receipt: BackendResourceMutationBatchReceipt,
) => repository.upsert(workspaceId, 'backend_resource_mutation_receipts', receipt);

const findResourceMutationReceiptByIdempotencyKey = async (
  repository: CognitiveOsResourceRepository,
  workspaceId: string,
  idempotencyKey: string,
) =>
  (await repository.list(workspaceId, 'backend_resource_mutation_receipts')).find(
    (receipt) => receipt.idempotencyKey === idempotencyKey,
  );

const recordResourceMutationReceiptReplay = async ({
  batchId,
  now,
  repository,
  receipt,
  workspaceId,
}: {
  batchId: string;
  now: string;
  repository: CognitiveOsResourceRepository;
  receipt: BackendResourceMutationBatchReceipt;
  workspaceId: string;
}) => {
  const replayedBatchIds = [
    batchId,
    ...(receipt.replayedBatchIds ?? []).filter((candidate) => candidate !== batchId),
  ].slice(0, 10);
  const replayedReceipt: BackendResourceMutationBatchReceipt = {
    ...receipt,
    replayCount: (receipt.replayCount ?? 0) + 1,
    lastReplayedAt: now,
    lastReplayBatchId: batchId,
    replayedBatchIds,
  };

  await persistResourceMutationReceipt(repository, workspaceId, replayedReceipt);

  return replayedReceipt;
};

const isChannelCanvasBlockResource = (row: unknown): row is ChannelCanvasBlock =>
  isRecord(row) &&
  typeof row.id === 'string' &&
  typeof row.canvasId === 'string' &&
  typeof row.channelId === 'string' &&
  typeof row.body === 'string' &&
  typeof row.title === 'string' &&
  Array.isArray(row.sourceRefs);

const isChannelListItemResource = (row: unknown): row is ChannelListItem =>
  isRecord(row) &&
  typeof row.id === 'string' &&
  typeof row.listId === 'string' &&
  typeof row.channelId === 'string' &&
  typeof row.title === 'string' &&
  isRecord(row.fieldValues) &&
  Array.isArray(row.sourceRefs);

const loadResourceMutationGovernanceArtifacts = async ({
  receipt,
  repository,
  workspaceId,
}: {
  receipt: BackendResourceMutationBatchReceipt;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const canvasBlocks: ChannelCanvasBlock[] = [];
  const listItems: ChannelListItem[] = [];

  for (const step of receipt.steps) {
    if (step.status !== 'succeeded' || !step.resourceId) {
      continue;
    }

    if (step.tableName === 'channel_canvas_blocks') {
      const row = await repository.get(workspaceId, 'channel_canvas_blocks', step.resourceId);
      if (isChannelCanvasBlockResource(row)) {
        canvasBlocks.push(row);
      }
      continue;
    }

    if (step.tableName === 'channel_list_items') {
      const row = await repository.get(workspaceId, 'channel_list_items', step.resourceId);
      if (isChannelListItemResource(row)) {
        listItems.push(row);
      }
    }
  }

  return { canvasBlocks, listItems };
};

const persistResourceMutationGovernanceDiscovery = async ({
  actorId,
  actorName,
  now,
  receipt,
  repository,
  workspaceId,
}: {
  actorId: string;
  actorName?: string;
  now: string;
  receipt: BackendResourceMutationBatchReceipt;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  const { canvasBlocks, listItems } = await loadResourceMutationGovernanceArtifacts({
    receipt,
    repository,
    workspaceId,
  });

  if (canvasBlocks.length === 0 && listItems.length === 0) {
    return;
  }

  const discovery = buildChannelWorkArtifactGovernanceDiscovery({
    actorId,
    actorName,
    canvasBlocks,
    listItems,
    now,
  });

  await Promise.all(
    discovery.auditEvents.map((event) => repository.upsert(workspaceId, 'audit_events', event)),
  );
};

const parseResourceMutationBatchSteps = (
  rawSteps: unknown,
): { steps: BackendResourceMutationStep[]; error?: undefined } | { steps?: undefined; error: string } => {
  if (!Array.isArray(rawSteps) || rawSteps.length === 0) {
    return { error: 'Resource mutation batch steps are required.' };
  }

  const steps: BackendResourceMutationStep[] = [];

  for (const [index, step] of rawSteps.entries()) {
    if (!isRecord(step)) {
      return { error: `Resource mutation batch step ${index + 1} must be an object.` };
    }

    const { id, operation, resourceId, tableName } = step;
    if (typeof id !== 'string' || !id) {
      return { error: `Resource mutation batch step ${index + 1} id is required.` };
    }
    if (operation !== 'delete' && operation !== 'patch' && operation !== 'upsert') {
      return { error: `Resource mutation batch step ${id} operation must be delete, patch, or upsert.` };
    }
    if (typeof tableName !== 'string' || !isResourceTableName(tableName)) {
      return { error: `Resource mutation batch step ${id} table is not defined.` };
    }
    if (resourceId !== undefined && typeof resourceId !== 'string') {
      return { error: `Resource mutation batch step ${id} resourceId must be a string.` };
    }

    if (operation === 'delete') {
      if (!resourceId) {
        return { error: `Resource mutation batch step ${id} resourceId is required for delete.` };
      }

      steps.push({
        id,
        operation,
        resourceId,
        tableName,
        run: (api) => api.deleteResource(tableName, resourceId),
      });
      continue;
    }

    if (operation === 'patch') {
      if (!resourceId) {
        return { error: `Resource mutation batch step ${id} resourceId is required for patch.` };
      }
      if (!isRecord(step.patch)) {
        return { error: `Resource mutation batch step ${id} patch body is required.` };
      }
      const patch = step.patch;

      steps.push({
        id,
        operation,
        patch,
        resourceId,
        tableName,
        run: (api) => api.patchResource(tableName, resourceId, patch),
      });
      continue;
    }

    if (!isRecord(step.row)) {
      return { error: `Resource mutation batch step ${id} row body is required.` };
    }

    steps.push({
      id,
      operation,
      resourceId,
      row: step.row,
      tableName,
      run: (api) => api.upsertResource(tableName, step.row, resourceId),
    });
  }

  return { steps };
};

const normalizeWorkflowPatchForSnapshot = <Patch extends Record<string, unknown>>(patch: Patch) => {
  const workflowPatch = patch as Partial<CognitiveOsSnapshot> & {
    ideaRows?: CognitiveOsSnapshot['ideas'];
    opportunityRows?: CognitiveOsSnapshot['opportunities'];
    signalRows?: CognitiveOsSnapshot['signals'];
  };

  return {
    ...workflowPatch,
    ...(workflowPatch.ideaRows ? { ideas: workflowPatch.ideaRows } : {}),
    ...(workflowPatch.opportunityRows ? { opportunities: workflowPatch.opportunityRows } : {}),
    ...(workflowPatch.signalRows ? { signals: workflowPatch.signalRows } : {}),
  };
};

const findIdeaProjectPackage = (
  snapshot: CognitiveOsSnapshot,
  ideaId: string,
): ProjectInitiationPackage | undefined => {
  const idea = snapshot.ideas.find((item) => item.id === ideaId);

  if (!idea) {
    return undefined;
  }

  const draftPackage = buildProjectInitiationPackage(idea);

  return {
    ...draftPackage,
    status: snapshot.projectStatuses[idea.id] ?? draftPackage.status,
  };
};

const buildChannelCommandContext = (snapshot: CognitiveOsSnapshot, channelId: string) => {
  const channel = snapshot.channels.find((item) => item.id === channelId);

  if (!channel) {
    return undefined;
  }

  const workspace = buildChannelWorkspace(
    channel,
    snapshot.channelMembers,
    snapshot.channelMessages,
    snapshot.topics,
    snapshot.cognitiveDiffs,
    snapshot.actions,
  );
  const summary = buildChannelSummarySnapshot(workspace, snapshot.ideas, snapshot.knowledgeCandidates);
  const packet = buildChannelKnowledgePacket(workspace, summary, snapshot.ideas, snapshot.knowledgeCandidates);

  return {
    workspace,
    summary,
    packet,
    candidate: buildChannelIdeaCandidate(workspace, summary, packet),
  };
};

const buildProjectWorkOrders = (snapshot: CognitiveOsSnapshot, ideaId: string) => {
  const projectPackage = findIdeaProjectPackage(snapshot, ideaId);

  if (!projectPackage) {
    return undefined;
  }

  return buildProductionWorkOrders(buildProductionPipeline(projectPackage)).map(
    (item) => snapshot.workOrderOverrides[item.id] ?? item,
  );
};

const runProjectManagementConnectorRequest = (
  request: ProjectManagementConnectorRequest,
  options: CognitiveOsBackendServiceOptions,
  now: () => string,
  resumeReceipt?: ProjectManagementConnectorReceipt,
) => {
  if (request.targetSystem === 'generic') {
    return runGenericProjectManagementAdapter(request, {
      ...options.genericConnector,
      now,
    });
  }

  if (request.targetSystem === 'plane') {
    return runPlaneProjectManagementAdapter(request, {
      ...options.planeConnector,
      now,
    });
  }

  if (request.targetSystem === 'jira') {
    return runJiraProjectManagementAdapter(request, {
      ...options.jiraConnector,
      now,
      resumeReceipt,
    });
  }

  return undefined;
};

type EnterpriseBackendAuthorization =
  | {
      auditEvent: AuditEvent;
      decision: EnterpriseAuthorizationDecision;
      identity?: BackendRequestIdentity;
      status?: number;
    }
  | undefined;

type EnterpriseResourceReadTarget = {
  action: EnterprisePermissionAction;
  resource: Omit<EnterpriseResourceRef, 'tenantId' | 'workspaceId'>;
};

const resolveEnterpriseRoleBindings = async ({
  options,
  repository,
  workspaceId,
}: {
  options: CognitiveOsBackendServiceOptions;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  if (!options.enterpriseAccess) {
    return [];
  }

  const persistedRoleBindings = await repository.list(workspaceId, 'role_bindings');

  return [...options.enterpriseAccess.roleBindings, ...persistedRoleBindings];
};

const authorizeEnterpriseBackendAction = async ({
  action,
  actor,
  actorType,
  idempotencyKey,
  now,
  options,
  repository,
  resource,
  sourceRefs,
  workspaceId,
}: {
  action: EnterprisePermissionAction;
  actor?: string;
  actorType?: unknown;
  idempotencyKey?: string;
  now: string;
  options: CognitiveOsBackendServiceOptions;
  repository: CognitiveOsResourceRepository;
  resource: Omit<EnterpriseResourceRef, 'tenantId' | 'workspaceId'>;
  sourceRefs?: string[];
  workspaceId: string;
}): Promise<EnterpriseBackendAuthorization> => {
  if (!options.enterpriseAccess) {
    return undefined;
  }

  const principalType = isEnterprisePrincipalType(actorType) ? actorType : 'user';
  const roleBindings = await resolveEnterpriseRoleBindings({
    options,
    repository,
    workspaceId,
  });
  const decision = authorizeEnterpriseAction(
    {
      actor: {
        id: actor ?? options.enterpriseAccess.defaultActorId ?? 'anonymous',
        serviceAccountId: principalType === 'service_account' ? actor : undefined,
        type: principalType,
      },
      roleBindings,
      tenantId: options.enterpriseAccess.tenantId,
      workspaceId,
    },
    {
      action,
      idempotencyKey,
      resource: {
        ...resource,
        tenantId: options.enterpriseAccess.tenantId,
        workspaceId,
      },
      sourceRefs,
    },
  );

  return {
    auditEvent: buildAuditEventFromEnterpriseDecision(decision, now),
    decision,
  };
};

const buildRequestIdentityErrorAuthorization = ({
  action,
  error,
  idempotencyKey,
  now,
  options,
  resource,
  sourceRefs,
  workspaceId,
}: {
  action: EnterprisePermissionAction;
  error: RequestIdentityError;
  idempotencyKey?: string;
  now: string;
  options: CognitiveOsBackendServiceOptions;
  resource: Omit<EnterpriseResourceRef, 'tenantId' | 'workspaceId'>;
  sourceRefs?: string[];
  workspaceId: string;
}) => {
  if (!options.enterpriseAccess) {
    return undefined;
  }

  const decision = {
    action,
    actorId: 'invalid-identity',
    actorType: 'user' as const,
    allowed: false,
    idempotencyKey,
    reason: error.message,
    resource: {
      ...resource,
      tenantId: options.enterpriseAccess.tenantId,
      workspaceId,
    },
    sourceRefs: sourceRefs ?? [],
    tenantId: options.enterpriseAccess.tenantId,
    workspaceId,
  };

  return {
    auditEvent: buildAuditEventFromEnterpriseDecision(decision, now),
    decision,
    status: error.status,
  };
};

const buildRequestIdentityScopeAuthorization = ({
  action,
  identity,
  idempotencyKey,
  now,
  options,
  resource,
  sourceRefs,
  workspaceId,
}: {
  action: EnterprisePermissionAction;
  identity: ReturnType<typeof readEnterpriseRequestIdentity>;
  idempotencyKey?: string;
  now: string;
  options: CognitiveOsBackendServiceOptions;
  resource: Omit<EnterpriseResourceRef, 'tenantId' | 'workspaceId'>;
  sourceRefs?: string[];
  workspaceId: string;
}) => {
  if (!options.enterpriseAccess) {
    return undefined;
  }

  const expectedTenantId = options.enterpriseAccess.tenantId;
  const reason =
    identity.tenantId && identity.tenantId !== expectedTenantId
      ? `Identity tenant ${identity.tenantId} is outside configured tenant ${expectedTenantId}.`
      : identity.workspaceId && identity.workspaceId !== workspaceId
        ? `Identity workspace ${identity.workspaceId} is outside target workspace ${workspaceId}.`
        : undefined;

  if (!reason) {
    return undefined;
  }

  const decision = {
    action,
    actorId: identity.actor ?? 'invalid-identity',
    actorType: identity.actorType ?? ('user' as const),
    allowed: false,
    idempotencyKey,
    reason,
    resource: {
      ...resource,
      tenantId: expectedTenantId,
      workspaceId,
    },
    sourceRefs: sourceRefs ?? [],
    tenantId: expectedTenantId,
    workspaceId,
  };

  return {
    auditEvent: buildAuditEventFromEnterpriseDecision(decision, now),
    decision,
    status: 403,
  };
};

const authorizeEnterpriseRequestAction = async ({
  action,
  body,
  idempotencyKey,
  now,
  options,
  repository,
  request,
  resource,
  sourceRefs,
  workspaceId,
}: {
  action: EnterprisePermissionAction;
  body: unknown;
  idempotencyKey?: string;
  now: string;
  options: CognitiveOsBackendServiceOptions;
  repository: CognitiveOsResourceRepository;
  request: Request;
  resource: Omit<EnterpriseResourceRef, 'tenantId' | 'workspaceId'>;
  sourceRefs?: string[];
  workspaceId: string;
}) => {
  let identity: ReturnType<typeof readEnterpriseRequestIdentity>;

  try {
    identity = readEnterpriseRequestIdentity(request, body, {
      enterpriseRequired: !!options.enterpriseAccess,
    });
  } catch (error) {
    if (error instanceof RequestIdentityError) {
      return buildRequestIdentityErrorAuthorization({
        action,
        error,
        idempotencyKey,
        now,
        options,
        resource,
        sourceRefs,
        workspaceId,
      });
    }

    throw error;
  }

  const scopeAuthorization = buildRequestIdentityScopeAuthorization({
    action,
    identity,
    idempotencyKey,
    now,
    options,
    resource,
    sourceRefs,
    workspaceId,
  });

  if (scopeAuthorization) {
    return scopeAuthorization;
  }

  return authorizeEnterpriseBackendAction({
    action,
    actor: identity.actor,
    actorType: identity.actorType,
    idempotencyKey,
    now,
    options,
    repository,
    resource,
    sourceRefs,
    workspaceId,
  });
};

const authorizeEnterpriseRequestAnyAction = async ({
  actions,
  body,
  idempotencyKey,
  now,
  options,
  repository,
  request,
  resource,
  sourceRefs,
  workspaceId,
}: {
  actions: EnterprisePermissionAction[];
  body: unknown;
  idempotencyKey?: string;
  now: string;
  options: CognitiveOsBackendServiceOptions;
  repository: CognitiveOsResourceRepository;
  request: Request;
  resource: Omit<EnterpriseResourceRef, 'tenantId' | 'workspaceId'>;
  sourceRefs?: string[];
  workspaceId: string;
}) => {
  let deniedAuthorization: EnterpriseBackendAuthorization;

  for (const action of actions) {
    const authorization = await authorizeEnterpriseRequestAction({
      action,
      body,
      idempotencyKey,
      now,
      options,
      repository,
      request,
      resource,
      sourceRefs,
      workspaceId,
    });

    if (!authorization || authorization.decision.allowed) {
      return authorization;
    }

    deniedAuthorization = authorization;
  }

  return deniedAuthorization;
};

const authorizeConnectorEndpointRequest = async ({
  action,
  body,
  idempotencyKey,
  now,
  options,
  repository,
  request,
  sourceRefs,
  targetSystem,
}: {
  action: 'connector.config_validate' | 'connector.run';
  body: unknown;
  idempotencyKey?: string;
  now: string;
  options: CognitiveOsBackendServiceOptions;
  repository: CognitiveOsResourceRepository;
  request: Request;
  sourceRefs?: string[];
  targetSystem: ProjectManagementTargetSystem;
}) => {
  let identity: ReturnType<typeof readEnterpriseRequestIdentity>;

  try {
    identity = readEnterpriseRequestIdentity(request, body, {
      enterpriseRequired: !!options.enterpriseAccess,
    });
  } catch (error) {
    if (error instanceof RequestIdentityError) {
      return buildRequestIdentityErrorAuthorization({
        action,
        error,
        idempotencyKey,
        now,
        options,
        resource: {
          id: targetSystem,
          type: 'connector',
        },
        sourceRefs: sourceRefs ?? [`connector:${targetSystem}`],
        workspaceId: getWorkspaceId(undefined, isRecord(body) ? body : {}),
      });
    }

    throw error;
  }

  const workspaceId = getWorkspaceId(undefined, identity);
  const scopeAuthorization = buildRequestIdentityScopeAuthorization({
    action,
    identity,
    idempotencyKey,
    now,
    options,
    resource: {
      id: targetSystem,
      type: 'connector',
    },
    sourceRefs: sourceRefs ?? [`connector:${targetSystem}`],
    workspaceId,
  });

  if (scopeAuthorization) {
    return scopeAuthorization;
  }

  return authorizeEnterpriseBackendAction({
    action,
    actor: identity.actor,
    actorType: identity.actorType,
    idempotencyKey,
    now,
    options,
    repository,
    resource: {
      id: targetSystem,
      type: 'connector',
    },
    sourceRefs: sourceRefs ?? [`connector:${targetSystem}`],
    workspaceId,
  });
};

const readBodyActor = (body: unknown) => {
  if (!isRecord(body)) {
    return undefined;
  }

  return typeof body.actor === 'string'
    ? body.actor
    : typeof body.actorId === 'string'
      ? body.actorId
      : typeof body.triggeredBy === 'string'
        ? body.triggeredBy
        : undefined;
};

const resolveGovernanceActor = ({
  authorization,
  body,
  fallback,
  options,
  request,
}: {
  authorization?: EnterpriseBackendAuthorization;
  body: unknown;
  fallback: string;
  options: CognitiveOsBackendServiceOptions;
  request: Request;
}) => {
  const bodyActor = readBodyActor(body);

  if (!options.enterpriseAccess) {
    return bodyActor ?? fallback;
  }

  if (authorization?.decision.allowed && authorization.decision.matchedRole === 'channel_admin') {
    return bodyActor ?? authorization.decision.actorId ?? fallback;
  }

  const identity = readEnterpriseRequestIdentity(request, body, {
    enterpriseRequired: true,
  });

  return identity.actor ?? bodyActor ?? fallback;
};

const resolveCommandActor = ({
  authorization,
  body,
  fallback,
  options,
  request,
}: {
  authorization?: EnterpriseBackendAuthorization;
  body: unknown;
  fallback: string;
  options: CognitiveOsBackendServiceOptions;
  request: Request;
}) => {
  const bodyActor = readBodyActor(body);

  if (!options.enterpriseAccess) {
    return bodyActor ?? fallback;
  }

  if (authorization?.decision.allowed) {
    return authorization.decision.actorId;
  }

  const identity = readEnterpriseRequestIdentity(request, body, {
    enterpriseRequired: true,
  });

  return identity.actor ?? bodyActor ?? fallback;
};

const traceConnectorReceiptRequestIdentity = ({
  authorization,
  body,
  fallback,
  options,
  receipt,
  request,
}: {
  authorization?: EnterpriseBackendAuthorization;
  body: unknown;
  fallback: string;
  options: CognitiveOsBackendServiceOptions;
  receipt: ProjectManagementConnectorReceipt;
  request: Request;
}): ProjectManagementConnectorReceipt => {
  const requestedBy = resolveCommandActor({
    authorization,
    body,
    fallback,
    options,
    request,
  });
  const serviceAccountId =
    options.enterpriseAccess &&
    authorization?.decision.allowed &&
    authorization.decision.actorType === 'service_account'
      ? authorization.decision.actorId
      : undefined;

  return {
    ...receipt,
    requestedBy,
    ...(serviceAccountId ? { serviceAccountId } : {}),
  };
};

const enterpriseResourceWriteTarget = (
  tableName: ResourceTableName,
  resourceId: string,
  body: unknown,
): { action: EnterprisePermissionAction; resource: Omit<EnterpriseResourceRef, 'tenantId' | 'workspaceId'> } | undefined => {
  const record = isRecord(body) ? body : {};
  const channelId = typeof record.channelId === 'string' ? record.channelId : resourceId;

  if (tableName === 'channels') {
    return {
      action: 'channel.manage',
      resource: {
        id: resourceId,
        type: 'channel',
      },
    };
  }

  if (tableName === 'channel_members') {
    return {
      action: 'channel.manage',
      resource: {
        id: channelId,
        type: 'channel',
      },
    };
  }

  if (tableName === 'channel_messages') {
    return {
      action: 'channel.write',
      resource: {
        id: channelId,
        type: 'channel',
      },
    };
  }

  if (tableName === 'channel_threads' || tableName === 'channel_pinned_items') {
    return {
      action: 'channel.write',
      resource: {
        id: channelId,
        type: 'channel',
      },
    };
  }

  if (tableName === 'channel_canvases' || tableName === 'channel_lists') {
    return {
      action: 'channel.manage',
      resource: {
        id: channelId,
        type: 'channel',
      },
    };
  }

  if (tableName === 'channel_canvas_blocks' || tableName === 'channel_list_items' || tableName === 'channel_huddle_notes') {
    return {
      action: 'channel.write',
      resource: {
        id: channelId,
        type: 'channel',
      },
    };
  }

  if (tableName === 'channel_discussions') {
    const parentChannelId =
      typeof record.parentChannelId === 'string'
        ? record.parentChannelId
        : typeof record.channelId === 'string'
          ? record.channelId
          : resourceId;

    return {
      action: 'channel.write',
      resource: {
        id: parentChannelId,
        type: 'channel',
      },
    };
  }

  if (tableName === 'cognitive_diffs') {
    return {
      action: 'channel.write',
      resource: {
        id: channelId,
        type: 'channel',
      },
    };
  }

  if (tableName === 'ideas') {
    const sourceChannelId = typeof record.sourceChannelId === 'string' ? record.sourceChannelId : undefined;

    return {
      action: 'idea.write',
      resource: {
        channelId: sourceChannelId,
        id: resourceId,
        type: 'idea',
      },
    };
  }

  if (tableName === 'signals' || tableName === 'opportunities') {
    const scopedChannelId = Array.isArray(record.channelIds)
      ? record.channelIds.find((item): item is string => typeof item === 'string')
      : undefined;

    return {
      action: 'idea.write',
      resource: {
        channelId: scopedChannelId,
        id: resourceId,
        type: 'idea',
      },
    };
  }

  if (tableName === 'project_initiation_packages') {
    return {
      action: 'project_package.write',
      resource: {
        id: resourceId,
        type: 'project_package',
      },
    };
  }

  if (tableName === 'actions') {
    return {
      action: 'approval.decide',
      resource: {
        id: resourceId,
        type: 'approval',
      },
    };
  }

  if (tableName === 'knowledge_interaction_records' || tableName === 'channel_knowledge_packets') {
    return {
      action: 'knowledge.sync',
      resource: {
        id: resourceId,
        type: 'knowledge_interaction',
      },
    };
  }

  if (tableName === 'external_information_sources') {
    return {
      action: 'scanner.source_manage',
      resource: {
        id: resourceId,
        type: 'scanner_source',
      },
    };
  }

  if (tableName === 'external_scanner_jobs' || tableName === 'external_information_scan_runs') {
    return {
      action: 'scanner.job_run',
      resource: {
        id: resourceId,
        type: 'scanner_run',
      },
    };
  }

  if (
    tableName === 'audit_events' ||
    tableName === 'backend_resource_mutation_receipts'
  ) {
    return {
      action: 'audit.write',
      resource: {
        id: resourceId,
        type: 'audit',
      },
    };
  }

  if (
    tableName === 'workflow_outbox_items' ||
    tableName === 'workflow_outbox_worker_runs' ||
    tableName === 'connector_worker_runs' ||
    tableName === 'backend_worker_cycles' ||
    tableName === 'notification_delivery_intents' ||
    tableName === 'notification_delivery_receipts' ||
    tableName === 'agent_runtime_runs'
  ) {
    return {
      action: 'operations.manage',
      resource: {
        id: resourceId,
        type: 'operations',
      },
    };
  }

  if (tableName === 'connector_configs' || tableName === 'connector_requests' || tableName === 'connector_jobs') {
    return {
      action: tableName === 'connector_configs' ? 'connector.config_validate' : 'connector.run',
      resource: {
        id: resourceId,
        type: 'connector',
      },
    };
  }

  if (
    tableName === 'agent_model_providers' ||
    tableName === 'agent_model_routes' ||
    tableName === 'managed_agents' ||
    tableName === 'service_credentials'
  ) {
    return {
      action: 'connector.config_validate',
      resource: {
        id: `${tableName.replace(/_/g, '-').replace(/s$/, '')}:${resourceId}`,
        type: 'connector',
      },
    };
  }

  if (tableName === 'role_bindings') {
    return {
      action: 'rbac.manage',
      resource: {
        id: `role-binding:${resourceId}`,
        type: 'enterprise_permission',
      },
    };
  }

  return undefined;
};

const getResourceForWriteAuthorization = async (
  repository: CognitiveOsResourceRepository,
  workspaceId: string,
  tableName: ResourceTableName,
  resourceId: string,
) => repository.get(workspaceId, tableName, resourceId);

const mergeWriteAuthorizationBody = (method: string, body: unknown, existing: unknown) => {
  if (isRecord(body) && isRecord(existing) && (method === 'PATCH' || method === 'BATCH:patch')) {
    return {
      ...existing,
      ...body,
    };
  }

  return body ?? existing;
};

const buildProjectPackageWriteTarget = async ({
  action,
  packageId,
  repository,
  workspaceId,
}: {
  action: EnterprisePermissionAction;
  packageId?: string;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}): Promise<EnterpriseResourceReadTarget | undefined> => {
  if (!packageId) {
    return undefined;
  }

  const projectPackage = await repository.get(workspaceId, 'project_initiation_packages', packageId);
  const idea = projectPackage?.ideaId ? await repository.get(workspaceId, 'ideas', projectPackage.ideaId) : undefined;

  return {
    action,
    resource: {
      channelId: idea?.sourceChannelId,
      id: packageId,
      type: 'project_package',
    },
  };
};

const enterpriseResourceWriteTargets = async ({
  body,
  repository,
  resourceId,
  tableName,
  workspaceId,
}: {
  body: unknown;
  repository: CognitiveOsResourceRepository;
  resourceId: string;
  tableName: ResourceTableName;
  workspaceId: string;
}): Promise<EnterpriseResourceReadTarget[]> => {
  const record = isRecord(body) ? body : {};

  if (tableName === 'channel_sections') {
    const channelIds = Array.from(
      new Set(
        Array.isArray(record.channelIds)
          ? record.channelIds.filter((item): item is string => typeof item === 'string' && !!item.trim())
          : [],
      ),
    );
    const scopedChannelIds = channelIds.length > 0 ? channelIds : [resourceId];

    return scopedChannelIds.map((channelId) => ({
      action: 'channel.manage',
      resource: {
        id: channelId,
        type: 'channel',
      },
    }));
  }

  if (tableName === 'knowledge_candidates' && typeof record.sourceChannelId === 'string') {
    return [{
      action: 'knowledge.sync',
      resource: {
        channelId: record.sourceChannelId,
        id: resourceId,
        type: 'knowledge_interaction',
      },
    }];
  }
  if (tableName === 'knowledge_candidates') {
    return [{
      action: 'knowledge.sync',
      resource: {
        id: resourceId,
        type: 'knowledge_interaction',
      },
    }];
  }

  if (tableName === 'project_initiation_packages' && typeof record.packageId === 'string') {
    const target = await buildProjectPackageWriteTarget({
      action: 'project_package.write',
      packageId: record.packageId,
      repository,
      workspaceId,
    });

    return target ? [target] : [];
  }

  if (tableName === 'project_handoff_payloads') {
    const ideaId = getProjectHandoffIdeaId(record);
    const idea = ideaId ? await repository.get(workspaceId, 'ideas', ideaId) : undefined;
    const packageId = isRecord(record.project) && typeof record.project.externalKey === 'string'
      ? record.project.externalKey
      : ideaId
        ? `pip-${ideaId}`
        : undefined;

    return [{
      action: 'project_package.handoff',
      resource: {
        channelId: idea?.sourceChannelId,
        id: packageId ?? resourceId,
        type: 'project_package',
      },
    }];
  }

  if (
    tableName === 'post_launch_review_sessions' ||
    tableName === 'production_work_orders' ||
    tableName === 'work_order_learning_entries'
  ) {
    const target = await buildProjectPackageWriteTarget({
      action: 'project_package.write',
      packageId: getProjectPackageIdFromLifecycleRow(tableName, record),
      repository,
      workspaceId,
    });

    return target
      ? [target]
      : [{
          action: 'project_package.write',
          resource: {
            id: resourceId,
            type: 'project_package',
          },
        }];
  }

  const fallbackTarget = enterpriseResourceWriteTarget(tableName, resourceId, body);

  return fallbackTarget ? [fallbackTarget] : [];
};

const enterpriseResourceReadTarget = (
  tableName: ResourceTableName,
  resourceId?: string,
): { action: EnterprisePermissionAction; resource: Omit<EnterpriseResourceRef, 'tenantId' | 'workspaceId'> } | undefined => {
  const id = resourceId ?? `${tableName}:list`;

  if (
    tableName === 'channels' ||
    tableName === 'channel_sections' ||
    tableName === 'channel_threads' ||
    tableName === 'channel_discussions' ||
    tableName === 'channel_pinned_items' ||
    tableName === 'channel_canvases' ||
    tableName === 'channel_canvas_blocks' ||
    tableName === 'channel_lists' ||
    tableName === 'channel_list_items' ||
    tableName === 'channel_huddle_notes' ||
    tableName === 'channel_members' ||
    tableName === 'channel_messages' ||
    tableName === 'channel_knowledge_packets' ||
    tableName === 'cognitive_diffs'
  ) {
    return {
      action: 'channel.read',
      resource: {
        id,
        type: 'channel',
      },
    };
  }

  if (
    tableName === 'ideas' ||
    tableName === 'idea_research_dossiers' ||
    tableName === 'signals' ||
    tableName === 'opportunities'
  ) {
    return {
      action: 'idea.read',
      resource: {
        id,
        type: 'idea',
      },
    };
  }

  if (
    tableName === 'project_initiation_packages' ||
    tableName === 'project_handoff_payloads' ||
    tableName === 'post_launch_review_sessions' ||
    tableName === 'production_work_orders' ||
    tableName === 'work_order_learning_entries'
  ) {
    return {
      action: 'project_package.read',
      resource: {
        id,
        type: 'project_package',
      },
    };
  }

  if (tableName === 'knowledge_interaction_records' || tableName === 'knowledge_candidates') {
    return {
      action: 'knowledge.query',
      resource: {
        id,
        type: 'knowledge_interaction',
      },
    };
  }

  if (tableName === 'external_information_sources') {
    return {
      action: 'scanner.source_manage',
      resource: {
        id,
        type: 'scanner_source',
      },
    };
  }

  if (tableName === 'external_scanner_jobs' || tableName === 'external_information_scan_runs') {
    return {
      action: 'scanner.job_run',
      resource: {
        id,
        type: 'scanner_run',
      },
    };
  }

  if (
    tableName === 'connector_configs' ||
    tableName === 'agent_model_providers' ||
    tableName === 'agent_model_routes' ||
    tableName === 'managed_agents' ||
    tableName === 'service_credentials'
  ) {
    return {
      action: 'connector.config_validate',
      resource: {
        id,
        type: 'connector',
      },
    };
  }

  if (tableName === 'connector_requests' || tableName === 'connector_jobs') {
    return {
      action: 'connector.run',
      resource: {
        id,
        type: 'connector',
      },
    };
  }

  if (
    tableName === 'audit_events' ||
    tableName === 'actions' ||
    tableName === 'workflow_outbox_items' ||
    tableName === 'workflow_outbox_worker_runs' ||
    tableName === 'connector_worker_runs' ||
    tableName === 'backend_worker_cycles' ||
    tableName === 'backend_resource_mutation_receipts' ||
    tableName === 'notification_delivery_intents' ||
    tableName === 'notification_delivery_receipts' ||
    tableName === 'agent_runtime_runs' ||
    tableName === 'agent_traces'
  ) {
    return {
      action: 'audit.read',
      resource: {
        id,
        type: 'audit',
      },
    };
  }

  if (tableName === 'role_bindings') {
    return {
      action: 'rbac.manage',
      resource: {
        id: `role-binding:${id}`,
        type: 'enterprise_permission',
      },
    };
  }

  return undefined;
};

const authorizeResourceReadEndpointRequest = async ({
  now,
  options,
  repository,
  request,
  resourceId,
  tableName,
  targetOverrides,
  workspaceId,
}: {
  now: string;
  options: CognitiveOsBackendServiceOptions;
  repository: CognitiveOsResourceRepository;
  request: Request;
  resourceId?: string;
  tableName: ResourceTableName;
  targetOverrides?: EnterpriseResourceReadTarget[];
  workspaceId: string;
}) => {
  const fallbackTarget = enterpriseResourceReadTarget(tableName, resourceId);
  const targets = targetOverrides?.length ? targetOverrides : fallbackTarget ? [fallbackTarget] : [];

  if (targets.length === 0) {
    return undefined;
  }
  const firstTarget = targets[0];

  let identity: ReturnType<typeof readEnterpriseRequestIdentity>;

  try {
    identity = readEnterpriseRequestIdentity(request, undefined, {
      enterpriseRequired: !!options.enterpriseAccess,
    });
  } catch (error) {
    if (error instanceof RequestIdentityError) {
      return buildRequestIdentityErrorAuthorization({
        action: firstTarget.action,
        error,
        idempotencyKey: `resource:GET:${tableName}:${resourceId ?? '*'}`,
        now,
        options,
        resource: firstTarget.resource,
        sourceRefs: [`resource:${tableName}:${resourceId ?? '*'}`],
        workspaceId,
      });
    }

    throw error;
  }

  const scopeAuthorization = buildRequestIdentityScopeAuthorization({
    action: firstTarget.action,
    identity,
    idempotencyKey: `resource:GET:${tableName}:${resourceId ?? '*'}`,
    now,
    options,
    resource: firstTarget.resource,
    sourceRefs: [`resource:${tableName}:${resourceId ?? '*'}`],
    workspaceId,
  });

  if (scopeAuthorization) {
    return scopeAuthorization;
  }

  let deniedAuthorization: EnterpriseBackendAuthorization;

  for (const target of targets) {
    const authorization = await authorizeEnterpriseBackendAction({
      action: target.action,
      actor: identity.actor,
      actorType: identity.actorType,
      idempotencyKey: `resource:GET:${tableName}:${resourceId ?? '*'}`,
      now,
      options,
      repository,
      resource: target.resource,
      sourceRefs: [`resource:${tableName}:${resourceId ?? '*'}`],
      workspaceId,
    });

    if (authorization?.decision.allowed) {
      return {
        ...authorization,
        identity,
      };
    }

    deniedAuthorization = deniedAuthorization ?? authorization;
  }

  return deniedAuthorization
    ? {
        ...deniedAuthorization,
        identity,
      }
    : undefined;
};

const getProjectHandoffIdeaId = (row: Record<string, unknown>) => {
  const documents = row.documents;

  if (Array.isArray(documents)) {
    for (const document of documents) {
      const traceability = isRecord(document) ? document.traceability : undefined;

      if (isRecord(traceability) && typeof traceability.ideaId === 'string') {
        return traceability.ideaId;
      }
    }
  }

  const project = row.project;
  if (isRecord(project) && typeof project.externalKey === 'string') {
    return project.externalKey.match(/pip-(.+)$/)?.[1];
  }

  return typeof row.id === 'string' ? row.id.match(/handoff-pipeline-pip-(.+)$/)?.[1] : undefined;
};

const getProjectPackageIdFromLifecycleRow = (tableName: ResourceTableName, row: Record<string, unknown>) => {
  if (tableName === 'post_launch_review_sessions') {
    if (typeof row.id === 'string') {
      return row.id.match(/^review-session-(.+)$/)?.[1];
    }

    return typeof row.knowledgeIntakePackageId === 'string'
      ? row.knowledgeIntakePackageId.match(/^knowledge-intake-(.+)$/)?.[1]
      : undefined;
  }

  if (
    (tableName === 'production_work_orders' || tableName === 'work_order_learning_entries') &&
    typeof row.pipelineId === 'string'
  ) {
    return row.pipelineId.match(/^pipeline-(.+)$/)?.[1];
  }

  return undefined;
};

const buildProjectPackageReadTargetsForPackageId = async (
  repository: CognitiveOsResourceRepository,
  workspaceId: string,
  packageId: string | undefined,
  resourceId: string,
): Promise<EnterpriseResourceReadTarget[]> => {
  const projectPackage = packageId ? await repository.get(workspaceId, 'project_initiation_packages', packageId) : undefined;
  const idea = projectPackage?.ideaId ? await repository.get(workspaceId, 'ideas', projectPackage.ideaId) : undefined;

  return idea?.sourceChannelId
    ? [{
        action: 'project_package.read',
        resource: {
          channelId: idea.sourceChannelId,
          id: resourceId,
          type: 'project_package',
        },
      }]
    : [];
};

const enterpriseResourceReadTargetsForRow = async (
  tableName: ResourceTableName,
  row: unknown,
  repository: CognitiveOsResourceRepository,
  workspaceId: string,
): Promise<EnterpriseResourceReadTarget[]> => {
  if (!isRecord(row)) {
    return [];
  }

  if (tableName === 'channels' && typeof row.id === 'string') {
    return [{
      action: 'channel.read',
      resource: {
        id: row.id,
        type: 'channel',
      },
    }];
  }

  if (tableName === 'actions' && typeof row.id === 'string') {
    const origin = isRecord(row.origin) ? row.origin : undefined;
    const channelId = typeof origin?.channelId === 'string' ? origin.channelId : undefined;

    if (channelId) {
      return [{
        action: 'channel.read',
        resource: {
          id: channelId,
          type: 'channel',
        },
      }];
    }

    if (typeof origin?.ideaId === 'string') {
      const idea = await repository.get(workspaceId, 'ideas', origin.ideaId);

      return idea?.sourceChannelId
        ? [{
            action: 'idea.read',
            resource: {
              channelId: idea.sourceChannelId,
              id: row.id,
              type: 'idea',
            },
          }]
        : [];
    }

    if (typeof origin?.dossierId === 'string') {
      const dossier = await repository.get(workspaceId, 'idea_research_dossiers', origin.dossierId);

      return dossier?.sourceChannelId
        ? [{
            action: 'idea.read',
            resource: {
              channelId: dossier.sourceChannelId,
              id: row.id,
              type: 'idea',
            },
          }]
        : [];
    }
  }

  if (
    tableName === 'channel_sections' &&
    typeof row.id === 'string' &&
    Array.isArray(row.channelIds)
  ) {
    return row.channelIds
      .filter((channelId): channelId is string => typeof channelId === 'string')
      .map((channelId) => ({
        action: 'channel.read',
        resource: {
          id: channelId,
          type: 'channel',
        },
      }));
  }

  if (
    (tableName === 'channel_threads' ||
      tableName === 'channel_pinned_items' ||
      tableName === 'channel_canvases' ||
      tableName === 'channel_canvas_blocks' ||
      tableName === 'channel_lists' ||
      tableName === 'channel_list_items' ||
      tableName === 'channel_huddle_notes') &&
    typeof row.channelId === 'string'
  ) {
    return [{
      action: 'channel.read',
      resource: {
        id: row.channelId,
        type: 'channel',
      },
    }];
  }

  if (tableName === 'channel_discussions' && typeof row.parentChannelId === 'string') {
    return [{
      action: 'channel.read',
      resource: {
        id: row.parentChannelId,
        type: 'channel',
      },
    }];
  }

  if (
    (tableName === 'channel_members' ||
      tableName === 'channel_messages' ||
      tableName === 'channel_knowledge_packets' ||
      tableName === 'notification_delivery_intents' ||
      tableName === 'notification_delivery_receipts' ||
      tableName === 'cognitive_diffs') &&
    typeof row.channelId === 'string'
  ) {
    return [{
      action: 'channel.read',
      resource: {
        id: row.channelId,
        type: 'channel',
      },
    }];
  }

  if (tableName === 'ideas' && typeof row.id === 'string' && typeof row.sourceChannelId === 'string') {
    return [{
      action: 'idea.read',
      resource: {
        channelId: row.sourceChannelId,
        id: row.id,
        type: 'idea',
      },
    }];
  }

  if (tableName === 'knowledge_candidates' && typeof row.id === 'string' && typeof row.sourceChannelId === 'string') {
    return [{
      action: 'knowledge.query',
      resource: {
        channelId: row.sourceChannelId,
        id: row.id,
        type: 'knowledge_interaction',
      },
    }];
  }

  if (tableName === 'knowledge_interaction_records' && typeof row.id === 'string') {
    const sourceRefs = Array.isArray(row.sourceRefs)
      ? row.sourceRefs.filter((ref): ref is string => typeof ref === 'string')
      : [];
    const channelId =
      (typeof row.channelId === 'string' ? row.channelId : undefined) ??
      (typeof row.permissionScope === 'string' ? row.permissionScope.match(/^channel:(.+)$/)?.[1] : undefined) ??
      sourceRefs.map((ref) => ref.match(/^channel:(.+)$/)?.[1]).find((ref): ref is string => typeof ref === 'string');

    if (channelId) {
      return [{
        action: 'knowledge.query',
        resource: {
          channelId,
          id: row.id,
          type: 'knowledge_interaction',
        },
      }];
    }

    const ideaId =
      (typeof row.ideaId === 'string' ? row.ideaId : undefined) ??
      sourceRefs.map((ref) => ref.match(/^idea:(.+)$/)?.[1]).find((ref): ref is string => typeof ref === 'string');
    if (ideaId) {
      const idea = await repository.get(workspaceId, 'ideas', ideaId);

      return idea?.sourceChannelId
        ? [{
            action: 'knowledge.query',
            resource: {
              channelId: idea.sourceChannelId,
              id: row.id,
              type: 'knowledge_interaction',
            },
          }]
        : [];
    }

    const projectPackageId =
      (typeof row.projectPackageId === 'string' ? row.projectPackageId : undefined) ??
      sourceRefs.map((ref) => ref.match(/^project_package:(.+)$/)?.[1]).find((ref): ref is string => typeof ref === 'string');
    if (projectPackageId) {
      const projectPackage = await repository.get(workspaceId, 'project_initiation_packages', projectPackageId);
      const idea = projectPackage?.ideaId ? await repository.get(workspaceId, 'ideas', projectPackage.ideaId) : undefined;

      return idea?.sourceChannelId
        ? [{
            action: 'knowledge.query',
            resource: {
              channelId: idea.sourceChannelId,
              id: row.id,
              type: 'knowledge_interaction',
            },
          }]
        : [];
    }
  }

  if (
    tableName === 'idea_research_dossiers' &&
    typeof row.id === 'string' &&
    typeof row.sourceChannelId === 'string'
  ) {
    return [{
      action: 'idea.read',
      resource: {
        channelId: row.sourceChannelId,
        id: row.id,
        type: 'idea',
      },
    }];
  }

  if (
    (tableName === 'signals' || tableName === 'opportunities') &&
    typeof row.id === 'string' &&
    Array.isArray(row.channelIds)
  ) {
    return row.channelIds
      .filter((channelId): channelId is string => typeof channelId === 'string')
      .map((channelId) => ({
        action: 'idea.read',
        resource: {
          channelId,
          id: row.id as string,
          type: 'idea',
        },
      }));
  }

  if (tableName === 'project_initiation_packages' && typeof row.ideaId === 'string' && typeof row.packageId === 'string') {
    const idea = await repository.get(workspaceId, 'ideas', row.ideaId);

    if (idea?.sourceChannelId) {
      return [{
        action: 'project_package.read',
        resource: {
          channelId: idea.sourceChannelId,
          id: row.packageId,
          type: 'project_package',
        },
      }];
    }
  }

  if (tableName === 'project_handoff_payloads' && typeof row.id === 'string') {
    const ideaId = getProjectHandoffIdeaId(row);
    const idea = ideaId ? await repository.get(workspaceId, 'ideas', ideaId) : undefined;

    if (idea?.sourceChannelId) {
      return [{
        action: 'project_package.read',
        resource: {
          channelId: idea.sourceChannelId,
          id: row.id,
          type: 'project_package',
        },
      }];
    }
  }

  if (
    (tableName === 'post_launch_review_sessions' ||
      tableName === 'production_work_orders' ||
      tableName === 'work_order_learning_entries') &&
    typeof row.id === 'string'
  ) {
    return buildProjectPackageReadTargetsForPackageId(
      repository,
      workspaceId,
      getProjectPackageIdFromLifecycleRow(tableName, row),
      row.id,
    );
  }

  return [];
};

const enterpriseResourceListSupportsRowFiltering = (tableName: ResourceTableName) =>
  tableName === 'channels' ||
  tableName === 'channel_sections' ||
  tableName === 'channel_threads' ||
  tableName === 'channel_discussions' ||
  tableName === 'channel_pinned_items' ||
  tableName === 'channel_canvases' ||
  tableName === 'channel_canvas_blocks' ||
  tableName === 'channel_lists' ||
  tableName === 'channel_list_items' ||
  tableName === 'channel_huddle_notes' ||
  tableName === 'channel_members' ||
  tableName === 'channel_messages' ||
  tableName === 'channel_knowledge_packets' ||
  tableName === 'notification_delivery_intents' ||
  tableName === 'notification_delivery_receipts' ||
  tableName === 'cognitive_diffs' ||
  tableName === 'actions' ||
  tableName === 'ideas' ||
  tableName === 'knowledge_interaction_records' ||
  tableName === 'knowledge_candidates' ||
  tableName === 'idea_research_dossiers' ||
  tableName === 'signals' ||
  tableName === 'opportunities' ||
  tableName === 'project_handoff_payloads' ||
  tableName === 'project_initiation_packages' ||
  tableName === 'post_launch_review_sessions' ||
  tableName === 'production_work_orders' ||
  tableName === 'work_order_learning_entries';

const buildFilteredResourceReadAuthorization = ({
  authorization,
  now,
  tableName,
  totalCount,
  visibleCount,
}: {
  authorization: NonNullable<EnterpriseBackendAuthorization>;
  now: string;
  tableName: ResourceTableName;
  totalCount: number;
  visibleCount: number;
}): NonNullable<EnterpriseBackendAuthorization> => {
  const decision = {
    ...authorization.decision,
    allowed: true,
    reason: `Filtered ${visibleCount} of ${totalCount} ${tableName} rows for ${authorization.decision.actorId}.`,
  };

  return {
    ...authorization,
    auditEvent: buildAuditEventFromEnterpriseDecision(decision, now),
    decision,
  };
};

const filterEnterpriseResourceListRows = async <TableName extends ResourceTableName>({
  authorization,
  now,
  options,
  repository,
  rows,
  tableName,
  workspaceId,
}: {
  authorization: NonNullable<EnterpriseBackendAuthorization>;
  now: string;
  options: CognitiveOsBackendServiceOptions;
  repository: CognitiveOsResourceRepository;
  rows: ResourceRowByTable[TableName][];
  tableName: TableName;
  workspaceId: string;
}) => {
  if (
    !options.enterpriseAccess ||
    !enterpriseResourceListSupportsRowFiltering(tableName) ||
    authorization.status ||
    authorization.decision.allowed ||
    !authorization.identity?.actor ||
    authorization.decision.actorId === 'anonymous'
  ) {
    return undefined;
  }

  const visibleRows: ResourceRowByTable[TableName][] = [];
  const identity = authorization.identity;

  for (const row of rows) {
    const targets = await enterpriseResourceReadTargetsForRow(tableName, row, repository, workspaceId);

    if (targets.length === 0) {
      if (tableName === 'actions' || tableName === 'knowledge_interaction_records') {
        continue;
      }

      return undefined;
    }

    const rowAllowed = await (async () => {
      for (const target of targets) {
        const rowAuthorization = await authorizeEnterpriseBackendAction({
          action: target.action,
          actor: identity.actor,
          actorType: identity.actorType,
          idempotencyKey: `resource:GET:${tableName}:${getResourceLikeId(row) ?? '*'}`,
          now,
          options,
          repository,
          resource: target.resource,
          sourceRefs: [`resource:${tableName}:${getResourceLikeId(row) ?? '*'}`],
          workspaceId,
        });

        if (rowAuthorization?.decision.allowed) {
          return true;
        }
      }

      return false;
    })();

    if (rowAllowed) {
      visibleRows.push(row);
    }
  }

  return {
    authorization: buildFilteredResourceReadAuthorization({
      authorization,
      now,
      tableName,
      totalCount: rows.length,
      visibleCount: visibleRows.length,
    }),
    rows: visibleRows,
  };
};

const authorizeResourceWriteEndpointRequest = async ({
  body,
  idempotencyKey,
  method,
  now,
  options,
  repository,
  request,
  resourceId,
  sourceRefs,
  tableName,
  targetBody,
  workspaceId,
}: {
  body: unknown;
  idempotencyKey?: string;
  method: string;
  now: string;
  options: CognitiveOsBackendServiceOptions;
  repository: CognitiveOsResourceRepository;
  request: Request;
  resourceId: string;
  sourceRefs?: string[];
  tableName: ResourceTableName;
  targetBody?: unknown;
  workspaceId: string;
}) => {
  const existing = await getResourceForWriteAuthorization(repository, workspaceId, tableName, resourceId);
  const authorizationBody = mergeWriteAuthorizationBody(method, targetBody ?? body, existing);
  const targets = await enterpriseResourceWriteTargets({
    body: authorizationBody,
    repository,
    resourceId,
    tableName,
    workspaceId,
  });

  if (targets.length === 0) {
    return undefined;
  }
  const firstTarget = targets[0];
  const authorizationIdempotencyKey = idempotencyKey ?? `resource:${method}:${tableName}:${resourceId}`;
  const authorizationSourceRefs = sourceRefs ?? [`resource:${tableName}:${resourceId}`];

  let identity: ReturnType<typeof readEnterpriseRequestIdentity>;

  try {
    identity = readEnterpriseRequestIdentity(request, body, {
      enterpriseRequired: !!options.enterpriseAccess,
    });
  } catch (error) {
    if (error instanceof RequestIdentityError) {
      return buildRequestIdentityErrorAuthorization({
        action: firstTarget.action,
        error,
        idempotencyKey: authorizationIdempotencyKey,
        now,
        options,
        resource: firstTarget.resource,
        sourceRefs: authorizationSourceRefs,
        workspaceId,
      });
    }

    throw error;
  }

  const scopeAuthorization = buildRequestIdentityScopeAuthorization({
    action: firstTarget.action,
    identity,
    idempotencyKey: authorizationIdempotencyKey,
    now,
    options,
    resource: firstTarget.resource,
    sourceRefs: authorizationSourceRefs,
    workspaceId,
  });

  if (scopeAuthorization) {
    return scopeAuthorization;
  }

  let allowedAuthorization: EnterpriseBackendAuthorization;
  let deniedAuthorization: EnterpriseBackendAuthorization;
  const requireAllTargets = tableName === 'channel_sections';

  for (const target of targets) {
    const authorization = await authorizeEnterpriseBackendAction({
      action: target.action,
      actor: identity.actor,
      actorType: identity.actorType,
      idempotencyKey: authorizationIdempotencyKey,
      now,
      options,
      repository,
      resource: target.resource,
      sourceRefs: authorizationSourceRefs,
      workspaceId,
    });

    if (authorization?.decision.allowed) {
      if (requireAllTargets) {
        allowedAuthorization = allowedAuthorization ?? authorization;
        continue;
      }

      return authorization;
    }

    deniedAuthorization = deniedAuthorization ?? authorization;

    if (requireAllTargets) {
      return authorization;
    }
  }

  return requireAllTargets ? allowedAuthorization : deniedAuthorization;
};

const getResourceMutationStepWriteBody = (step: BackendResourceMutationStep) => {
  if (step.operation === 'patch') {
    return step.patch;
  }

  if (step.operation === 'upsert') {
    return step.row;
  }

  return undefined;
};

const getResourceMutationStepResourceId = (step: BackendResourceMutationStep) =>
  step.resourceId ?? (step.operation === 'upsert' ? getResourceLikeId(step.row) : undefined);

const getChannelListItemAuditBatchAuthorizationTarget = (
  step: BackendResourceMutationStep,
  steps: BackendResourceMutationStep[],
):
  | {
      resourceId: string;
      tableName: ResourceTableName;
      targetBody: unknown;
    }
  | undefined => {
  if (step.operation !== 'upsert' || step.tableName !== 'audit_events' || !isRecord(step.row)) {
    return undefined;
  }

  const auditRow = step.row;
  const metadata = isRecord(auditRow.metadata) ? auditRow.metadata : {};
  const targetId = typeof auditRow.targetId === 'string' ? auditRow.targetId : undefined;
  const channelId = typeof metadata.channelId === 'string' ? metadata.channelId : undefined;
  const listId = typeof metadata.listId === 'string' ? metadata.listId : undefined;

  if (
    auditRow.action !== 'channel_list.item_created' ||
    auditRow.targetType !== 'ChannelListItem' ||
    !targetId ||
    !channelId ||
    !listId
  ) {
    return undefined;
  }

  const itemStep = steps.find((candidate) => {
    if (candidate.operation !== 'upsert' || candidate.tableName !== 'channel_list_items' || !isRecord(candidate.row)) {
      return false;
    }

    const itemResourceId = candidate.resourceId ?? getResourceLikeId(candidate.row);
    return (
      itemResourceId === targetId &&
      candidate.row.id === targetId &&
      candidate.row.channelId === channelId &&
      candidate.row.listId === listId
    );
  });

  return itemStep && itemStep.operation === 'upsert'
    ? {
        resourceId: targetId,
        tableName: 'channel_list_items',
        targetBody: itemStep.row,
      }
    : undefined;
};

interface ResourceMutationBatchAuthorization {
  authorizations: Array<NonNullable<EnterpriseBackendAuthorization>>;
  deniedAuthorization?: NonNullable<EnterpriseBackendAuthorization>;
}

const authorizeResourceMutationBatchRequest = async ({
  body,
  now,
  options,
  repository,
  request,
  steps,
  workspaceId,
}: {
  body: unknown;
  now: string;
  options: CognitiveOsBackendServiceOptions;
  repository: CognitiveOsResourceRepository;
  request: Request;
  steps: BackendResourceMutationStep[];
  workspaceId: string;
}): Promise<ResourceMutationBatchAuthorization | undefined> => {
  const authorizations: Array<NonNullable<EnterpriseBackendAuthorization>> = [];
  const batchIdempotencyKey =
    isRecord(body) && typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
      ? body.idempotencyKey.trim()
      : undefined;

  for (const step of steps) {
    const resourceId = getResourceMutationStepResourceId(step);

    if (!resourceId) {
      continue;
    }

    const batchScopedAuditTarget = getChannelListItemAuditBatchAuthorizationTarget(step, steps);
    const authorization = await authorizeResourceWriteEndpointRequest({
      body,
      idempotencyKey: batchIdempotencyKey,
      method: `BATCH:${step.operation}`,
      now,
      options,
      repository,
      request,
      resourceId: batchScopedAuditTarget?.resourceId ?? resourceId,
      sourceRefs: [
        ...(batchIdempotencyKey ? [batchIdempotencyKey] : []),
        `resource:${step.tableName}:${resourceId}`,
      ],
      tableName: batchScopedAuditTarget?.tableName ?? (step.tableName as ResourceTableName),
      targetBody: batchScopedAuditTarget?.targetBody ?? getResourceMutationStepWriteBody(step),
      workspaceId,
    });

    if (authorization) {
      authorizations.push(authorization);

      if (!authorization.decision.allowed) {
        return {
          authorizations,
          deniedAuthorization: authorization,
        };
      }
    }
  }

  return authorizations.length > 0 ? { authorizations } : undefined;
};

const enterpriseForbiddenResponse = (authorization: NonNullable<EnterpriseBackendAuthorization>) =>
  jsonResponse(
    {
      auditEvent: authorization.auditEvent,
      authorizationDecision: authorization.decision,
      error: authorization.decision.reason,
    },
    'status' in authorization && typeof authorization.status === 'number' ? authorization.status : 403,
  );

const workflowExecutionForbiddenResponse = (decision: ChannelWorkflowExecutionDecision) =>
  jsonResponse(
    {
      deniedStepId: decision.deniedStepId,
      error: decision.reason,
      requiredActorIds: decision.requiredActorIds,
    },
    403,
  );

const persistEnterpriseAuthorizationAuditEvent = async ({
  authorization,
  repository,
  workspaceId,
}: {
  authorization?: EnterpriseBackendAuthorization;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  if (!authorization) {
    return;
  }

  await repository.upsert(workspaceId, 'audit_events', authorization.auditEvent);
};

const persistEnterpriseAuthorizationAuditEvents = async ({
  authorizations,
  repository,
  workspaceId,
}: {
  authorizations: Array<NonNullable<EnterpriseBackendAuthorization>>;
  repository: CognitiveOsResourceRepository;
  workspaceId: string;
}) => {
  for (const authorization of authorizations) {
    await persistEnterpriseAuthorizationAuditEvent({
      authorization,
      repository,
      workspaceId,
    });
  }
};

const authorizeAuditReadEndpoint = async ({
  now,
  options,
  repository,
  request,
  resourceId,
  workspaceId,
}: {
  now: string;
  options: CognitiveOsBackendServiceOptions;
  repository: CognitiveOsResourceRepository;
  request: Request;
  resourceId: string;
  workspaceId: string;
}) => {
  const authorization = await authorizeResourceReadEndpointRequest({
    now,
    options,
    repository,
    request,
    resourceId,
    tableName: 'audit_events',
    workspaceId,
  });

  await persistEnterpriseAuthorizationAuditEvent({
    authorization,
    repository,
    workspaceId,
  });

  return authorization && !authorization.decision.allowed ? enterpriseForbiddenResponse(authorization) : undefined;
};

const resolveSearchAnswerVisibleChannelIds = async ({
  body,
  channelIds,
  now,
  options,
  query,
  repository,
  request,
  requestedVisibleChannelIds,
  workspaceId,
}: {
  body: unknown;
  channelIds: string[];
  now: string;
  options: CognitiveOsBackendServiceOptions;
  query: string;
  repository: CognitiveOsResourceRepository;
  request: Request;
  requestedVisibleChannelIds: string[];
  workspaceId: string;
}) => {
  const knownChannelIds = new Set(channelIds);
  const candidateVisibleChannelIds = uniqueStrings(requestedVisibleChannelIds).filter((channelId) =>
    knownChannelIds.has(channelId),
  );

  if (!options.enterpriseAccess) {
    return {
      authorizations: [] as Array<NonNullable<EnterpriseBackendAuthorization>>,
      effectiveVisibleChannelIds: candidateVisibleChannelIds,
    };
  }

  const authorizations: Array<NonNullable<EnterpriseBackendAuthorization>> = [];
  const effectiveVisibleChannelIds: string[] = [];

  for (const channelId of candidateVisibleChannelIds) {
    const authorization = await authorizeEnterpriseRequestAction({
      action: 'channel.read',
      body,
      idempotencyKey:
        request.headers.get('idempotency-key') ?? `search-answer:${workspaceId}:${channelId}:${query}`,
      now,
      options,
      repository,
      request,
      resource: {
        id: channelId,
        type: 'channel',
      },
      sourceRefs: [`channel:${channelId}`, `search-query:${query}`],
      workspaceId,
    });

    if (authorization) {
      authorizations.push(authorization);
    }

    if (!authorization || authorization.decision.allowed) {
      effectiveVisibleChannelIds.push(channelId);
    }
  }

  return {
    authorizations,
    effectiveVisibleChannelIds,
  };
};

const governanceForbiddenResponse = (governanceDecision: GovernanceEnforcementDecision) =>
  jsonResponse(
    {
      error: governanceDecision.reason,
      governanceDecision,
    },
    403,
  );

const governanceForbiddenApprovalResponse = async ({
  channelId,
  requestPayload,
  requestedActionLabel,
  repository,
  snapshot,
  targetId,
  targetType,
  workspaceId,
  governanceDecision,
  now,
}: {
  channelId?: string;
  governanceDecision: GovernanceEnforcementDecision;
  now: string;
  requestPayload?: Record<string, unknown>;
  requestedActionLabel: string;
  repository: CognitiveOsResourceRepository;
  snapshot: CognitiveOsSnapshot;
  targetId: string;
  targetType: string;
  workspaceId: string;
}) => {
  const outboxItem = createGovernanceApprovalOutboxItem(
    governanceDecision,
    {
      channelId,
      requestPayload,
      requestedActionLabel,
      targetId,
      targetType,
    },
    now,
  );
  const receipt = await persistGovernanceApprovalRequestResources({
    outboxItem,
    repository,
    workspaceId,
  });
  const updatedSnapshot = {
    ...snapshot,
    workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, [outboxItem]),
  };

  return jsonResponse(
    {
      error: governanceDecision.reason,
      governanceDecision,
      outboxItem,
      receipt,
      snapshot: updatedSnapshot,
    },
    403,
  );
};

const isPrivilegedProjectApprover = (actor: string) => actor === 'project-admin' || actor === 'platform-admin';

type BackendReadinessCheckStatus = 'ready' | 'configured' | 'not_configured';

interface BackendReadinessCheck {
  name: string;
  status: BackendReadinessCheckStatus;
  detail?: Record<string, unknown>;
}

const hasConfiguredValue = (value?: string) => !!value?.trim();

const buildGenericConnectorReadiness = (
  config?: CognitiveOsBackendServiceOptions['genericConnector'],
): BackendReadinessCheck => ({
  name: 'generic_project_management_connector',
  status: hasConfiguredValue(config?.endpointUrl) ? 'configured' : 'not_configured',
  detail: hasConfiguredValue(config?.endpointUrl)
    ? {
        endpointConfigured: true,
      }
    : {
        missingFields: ['endpointUrl'],
      },
});

const buildPlaneConnectorReadiness = (
  config?: CognitiveOsBackendServiceOptions['planeConnector'],
): BackendReadinessCheck => {
  const missingFields = ([
    ['baseUrl', config?.baseUrl],
    ['workspaceSlug', config?.workspaceSlug],
    ['apiKey', config?.apiKey],
  ] as const)
    .filter(([, value]) => !hasConfiguredValue(value))
    .map(([field]) => field);

  return {
    name: 'plane_project_management_connector',
    status: missingFields.length > 0 ? 'not_configured' : 'configured',
    detail:
      missingFields.length > 0
        ? { missingFields }
        : {
            baseUrl: config?.baseUrl,
            workspaceSlug: config?.workspaceSlug,
          },
  };
};

const buildJiraConnectorReadiness = (
  config?: CognitiveOsBackendServiceOptions['jiraConnector'],
): BackendReadinessCheck => {
  const deploymentKind = config?.deploymentKind ?? 'cloud';
  const authMode = config?.authMode ?? (deploymentKind === 'data_center' ? 'pat' : 'api_token');
  const missingFields: string[] = [];
  const cloudOauthGatewayConfigured =
    deploymentKind === 'cloud' &&
    authMode === 'oauth_app' &&
    (hasConfiguredValue(config?.cloudId) || hasConfiguredValue(config?.cloudIdRef));

  if (!hasConfiguredValue(config?.baseUrl) && !hasConfiguredValue(config?.baseUrlRef) && !cloudOauthGatewayConfigured) {
    missingFields.push('baseUrl');
  }
  if (!hasConfiguredValue(config?.projectKey) && !hasConfiguredValue(config?.projectKeyRef)) {
    missingFields.push('projectKey');
  }
  if (!hasConfiguredValue(config?.deploymentKind)) missingFields.push('deploymentKind');
  if (!hasConfiguredValue(config?.authMode)) missingFields.push('authMode');

  if (authMode === 'api_token') {
    if (!hasConfiguredValue(config?.email) && !hasConfiguredValue(config?.emailRef)) missingFields.push('email');
    if (!hasConfiguredValue(config?.apiToken) && !hasConfiguredValue(config?.apiTokenRef)) {
      missingFields.push('apiToken');
    }
  }
  if (
    authMode === 'pat' &&
    !hasConfiguredValue(config?.personalAccessToken) &&
    !hasConfiguredValue(config?.personalAccessTokenRef)
  ) {
    missingFields.push('personalAccessToken');
  }
  if (authMode === 'oauth_app' && !hasConfiguredValue(config?.bearerToken) && !hasConfiguredValue(config?.bearerTokenRef)) {
    missingFields.push('bearerToken');
  }
  if (
    deploymentKind === 'cloud' &&
    authMode === 'oauth_app' &&
    !hasConfiguredValue(config?.cloudId) &&
    !hasConfiguredValue(config?.cloudIdRef)
  ) {
    missingFields.push('cloudId');
  }

  return {
    name: 'jira_project_management_connector',
    status: missingFields.length > 0 ? 'not_configured' : 'configured',
    detail:
      missingFields.length > 0
        ? { authMode, deploymentKind, missingFields }
        : {
            authMode,
            baseUrl: config?.baseUrl,
            cloudIdConfigured: cloudOauthGatewayConfigured,
            deploymentKind,
            projectKey: config?.projectKey,
          },
  };
};

const buildKnowledgeIntegrationReadiness = (
  config?: CognitiveOsBackendServiceOptions['knowledgeIntegration'],
): BackendReadinessCheck => ({
  name: 'knowledge_integration_api',
  status: hasConfiguredValue(config?.baseUrl) ? 'configured' : 'not_configured',
  detail: hasConfiguredValue(config?.baseUrl)
    ? {
        baseUrl: config?.baseUrl,
        authConfigured: !!config?.auth?.userId,
      }
    : {
        missingFields: ['baseUrl'],
      },
});

const buildBackendReadiness = (options: CognitiveOsBackendServiceOptions): { ok: boolean; service: string; checks: BackendReadinessCheck[] } => ({
  ok: true,
  service: 'cognitive-os-backend',
  checks: [
    {
      name: 'workspace_store',
      status: 'ready',
    },
    {
      name: 'resource_repository',
      status: options.resourceRepository ? 'configured' : 'not_configured',
      detail: {
        mode: options.resourceRepository ? 'resource_repository' : 'snapshot',
      },
    },
    {
      name: 'enterprise_rbac',
      status: options.enterpriseAccess ? 'configured' : 'not_configured',
      detail: options.enterpriseAccess
        ? {
            roleBindingCount: options.enterpriseAccess.roleBindings.length,
            tenantId: options.enterpriseAccess.tenantId,
          }
        : undefined,
    },
    buildGenericConnectorReadiness(options.genericConnector),
    buildJiraConnectorReadiness(options.jiraConnector),
    buildKnowledgeIntegrationReadiness(options.knowledgeIntegration),
    buildPlaneConnectorReadiness(options.planeConnector),
  ],
});

export function createCognitiveOsBackendService(
  options: CognitiveOsBackendServiceOptions = {},
): CognitiveOsBackendService {
  const store = options.store ?? new MemoryWorkspaceStore({ now: options.now });
  const now = options.now ?? (() => new Date().toISOString());
  const resourceRepository = options.resourceRepository ?? new SnapshotResourceRepository(store, { now });
  const agentHubBaseUrl = options.agentHub?.baseUrl?.trim().replace(/\/+$/, '');
  const agentHubFetchFn = options.agentHub?.fetchFn ?? fetch;
  const agentHubServiceJwt = options.agentHub?.serviceJwt?.trim();
  const agentHubWebhookSecret = options.agentHub?.webhookSecret?.trim();
  const githubWebhookSecret = options.githubWebhookSecret?.trim();
  const knowledgeCallbackSharedSecret = options.knowledgeCallbackSharedSecret?.trim();
  const projectManagementCallbackSharedSecret = options.projectManagementCallbackSharedSecret?.trim();
  const slackFanoutBaseUrl = (options.slackFanout?.baseUrl?.trim() || 'https://slack.com/api').replace(/\/+$/, '');
  const slackFanoutBotToken = options.slackFanout?.botToken?.trim();
  const slackFanoutChannelId = options.slackFanout?.channelId?.trim();
  const slackFanoutFetchFn = options.slackFanout?.fetchFn ?? fetch;
  const jiraFanoutFetchFn = options.jiraConnector?.fetchFn ?? fetch;
  const resolveJiraWebhookSharedSecret = async (workspaceId: string) => {
    if (projectManagementCallbackSharedSecret) {
      return projectManagementCallbackSharedSecret;
    }

    const materialized = await materializeJiraProjectManagementAdapterConfig({
      config: {
        ...options.jiraConnector,
        now,
      },
      context: {
        purpose: 'jira_webhook',
        tenantId: options.enterpriseAccess?.tenantId,
        workspaceId,
      },
      resolver: options.secretResolver,
    });

    return materialized.config.webhookSecret?.trim();
  };
  const readRemoteJsonBody = async (response: Response) => {
    const contentType = response.headers.get('content-type') ?? '';

    if (!contentType.includes('application/json')) {
      return undefined;
    }

    try {
      return await response.json() as unknown;
    } catch {
      return undefined;
    }
  };
  const listKnownWorkspaceIds = async () => {
    const workspaceIds = await store.listWorkspaceIds();

    return workspaceIds.length > 0 ? workspaceIds : [defaultWorkspaceId];
  };
  const resolveWorkspaceIdByChannelId = async (channelId: string, preferredWorkspaceId?: string) => {
    const candidateWorkspaceIds = uniqueStrings([
      ...(preferredWorkspaceId ? [preferredWorkspaceId] : []),
      ...(await listKnownWorkspaceIds()),
    ]);

    for (const workspaceId of candidateWorkspaceIds) {
      const snapshot = await store.getSnapshot(workspaceId);
      const storedChannels = snapshot.channels;
      if (storedChannels.some((channel) => channel.id === channelId)) {
        return workspaceId;
      }

      const resourceChannels = await resourceRepository.list(workspaceId, 'channels');
      if (resourceChannels.some((channel) => channel.id === channelId)) {
        return workspaceId;
      }
    }

    return undefined;
  };
  const resolveWorkspaceIdByAgentHubExecutionId = async (executionId: string, preferredWorkspaceId?: string) => {
    const candidateWorkspaceIds = uniqueStrings([
      ...(preferredWorkspaceId ? [preferredWorkspaceId] : []),
      ...(await listKnownWorkspaceIds()),
    ]);

    for (const workspaceId of candidateWorkspaceIds) {
      const runs = await resourceRepository.list(workspaceId, 'agent_runtime_runs');
      if (findAgentRuntimeRunByExecutionId(runs, executionId)) {
        return workspaceId;
      }
    }

    return undefined;
  };
  const resolveWorkspaceIdForAgentHubEvent = async (event: AgentHubWebhookEvent) => {
    const orgWorkspaceId = readOptionalString(event.data.orgId);
    if (orgWorkspaceId) {
      const workspaceIds = await listKnownWorkspaceIds();
      if (workspaceIds.includes(orgWorkspaceId)) {
        return orgWorkspaceId;
      }
    }

    if (
      (event.event === 'execution.status_changed' || event.event === 'execution.replied') &&
      typeof event.data.channelId === 'string' &&
      event.data.channelId.trim()
    ) {
      const byChannel = await resolveWorkspaceIdByChannelId(event.data.channelId.trim(), orgWorkspaceId);
      if (byChannel) {
        return byChannel;
      }
    }

    if (event.event === 'execution.status_changed' || event.event === 'execution.replied') {
      return resolveWorkspaceIdByAgentHubExecutionId(event.data.executionId, orgWorkspaceId);
    }

    return orgWorkspaceId;
  };
  const resolveWorkspaceIdForExternalWebhook = async ({
    hintedWorkspaceId,
    channelId,
  }: {
    hintedWorkspaceId?: string;
    channelId?: string;
  }) => {
    if (hintedWorkspaceId?.trim()) {
      return hintedWorkspaceId.trim();
    }

    if (channelId?.trim()) {
      return resolveWorkspaceIdByChannelId(channelId.trim());
    }

    return undefined;
  };
  const postSlackOntologyChangeFanout = async (callback: KnowledgePlatformCallback) => {
    if (!slackFanoutBotToken || !slackFanoutChannelId) {
      return {
        skipped: true as const,
      };
    }

    const response = await slackFanoutFetchFn(`${slackFanoutBaseUrl}/chat.postMessage`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${slackFanoutBotToken}`,
        'content-type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify({
        channel: slackFanoutChannelId,
        text: buildOntologyChangeSlackText(callback),
      }),
    });
    const payload = await readRemoteJsonBody(response);

    if (!response.ok || (isRecord(payload) && payload.ok === false)) {
      throw new Error(
        isRecord(payload) && typeof payload.error === 'string'
          ? `Slack fan-out failed: ${payload.error}`
          : `Slack fan-out failed with HTTP ${response.status}.`,
      );
    }

    return {
      ok: true as const,
      responseStatus: response.status,
      responseBody: payload,
    };
  };
  const postJiraOntologyChangeFanout = async (callback: KnowledgePlatformCallback) => {
    if (!options.jiraConnector?.baseUrl?.trim() || !options.jiraConnector?.projectKey?.trim()) {
      return {
        skipped: true as const,
      };
    }

    const materialized = await materializeJiraProjectManagementAdapterConfig({
      config: {
        ...options.jiraConnector,
        now,
      },
      context: {
        purpose: 'jira_connector_run',
        tenantId: options.enterpriseAccess?.tenantId,
        workspaceId: callback.workspaceId,
      },
      resolver: options.secretResolver,
    });
    const jiraConfig = materialized.config;
    if (!jiraConfig.baseUrl?.trim() || !jiraConfig.projectKey?.trim()) {
      return {
        skipped: true as const,
      };
    }

    const issueInput = buildOntologyChangeJiraIssueInput({
      callback,
      projectKey: jiraConfig.projectKey,
    });
    const jiraAuthMode = jiraConfig.authMode ?? (jiraConfig.deploymentKind === 'data_center' ? 'pat' : 'api_token');
    const jiraHeaders: Record<string, string> = {
      accept: 'application/json',
      'content-type': 'application/json',
    };
    if (jiraAuthMode === 'api_token' && jiraConfig.email && jiraConfig.apiToken) {
      jiraHeaders.authorization = `Basic ${Buffer.from(`${jiraConfig.email}:${jiraConfig.apiToken}`).toString('base64')}`;
    }
    if (jiraAuthMode === 'pat' && jiraConfig.personalAccessToken) {
      jiraHeaders.authorization = `Bearer ${jiraConfig.personalAccessToken}`;
    }
    if (jiraAuthMode === 'oauth_app' && jiraConfig.bearerToken) {
      jiraHeaders.authorization = `Bearer ${jiraConfig.bearerToken}`;
    }

    const response = await jiraFanoutFetchFn(`${jiraConfig.baseUrl.replace(/\/+$/, '')}/rest/api/3/issue`, {
      method: 'POST',
      headers: jiraHeaders,
      body: JSON.stringify({
        fields: issueInput.fields,
      }),
    });
    const payload = await readRemoteJsonBody(response);

    if (!response.ok) {
      throw new Error(`Jira fan-out failed with HTTP ${response.status}.`);
    }

    return {
      ok: true as const,
      responseStatus: response.status,
      responseBody: payload,
      reviewUrl: issueInput.reviewUrl,
    };
  };
  const buildOntologyChangeFanoutAuditEvents = ({
    callback,
    fanout,
    occurredAt,
    workspaceId,
  }: {
    callback: KnowledgePlatformCallback;
    fanout: Record<
      'jira' | 'slack',
      {
        error?: string;
        ok?: boolean;
        responseStatus?: number;
        reviewUrl?: string;
        skipped?: boolean;
      }
    >;
    occurredAt: string;
    workspaceId: string;
  }): AuditEvent[] =>
    (['slack', 'jira'] as const).map((target) => {
      const result = fanout[target];
      const status = result.ok ? 'succeeded' : result.skipped ? 'skipped' : 'failed';
      const action: AuditEvent['action'] =
        status === 'succeeded'
          ? 'knowledge.callback_fanout_succeeded'
          : status === 'skipped'
            ? 'knowledge.callback_fanout_skipped'
            : 'knowledge.callback_fanout_failed';

      return {
        id: `audit-knowledge-callback-fanout-${compactSignalHubContractId(callback.id)}-${target}`,
        action,
        actor: 'SignalHub',
        ...(callback.channelId ? { channelId: callback.channelId } : {}),
        createdAt: occurredAt,
        metadata: {
          callbackId: callback.id,
          callbackKind: callback.kind,
          fanoutTarget: target,
          fanoutStatus: status,
          ...(result.error ? { error: result.error } : {}),
          ...(result.responseStatus ? { responseStatus: result.responseStatus } : {}),
          ...(result.reviewUrl ? { reviewUrl: result.reviewUrl } : {}),
          workspaceId,
        },
        result: status,
        sourceRefs: uniqueStrings([`knowledge-callback:${callback.id}`, ...callback.sourceRefs]),
        summary:
          status === 'succeeded'
            ? `OntoCore 本体变更回调已 fan-out 到 ${target}.`
            : status === 'skipped'
              ? `OntoCore 本体变更回调跳过 ${target} fan-out.`
              : `OntoCore 本体变更回调 ${target} fan-out 失败：${result.error ?? 'unknown error'}`,
        targetId: callback.taskId ?? callback.id,
        targetType: 'KnowledgeInteractionRecord',
      };
    });
  const dispatchExternalExecutionTrigger = async ({
    fallbackActor,
    trigger,
  }: {
    fallbackActor: string;
    trigger: ExternalWebhookExecutionTrigger;
  }) => {
    const workspaceId = await resolveWorkspaceIdForExternalWebhook({
      channelId: trigger.channelId,
      hintedWorkspaceId: trigger.workspaceId,
    });
    if (!workspaceId) {
      return {
        error: `Unable to resolve workspace for channel ${trigger.channelId}.`,
      } as const;
    }

    const agentHubIdempotencyKey = [
      'agenthub-execution',
      workspaceId,
      trigger.channelId,
      trigger.sourceEvent.sourceSystem,
      trigger.sourceEvent.sourceId ?? 'local',
      trigger.certaintyLevel,
    ].join(':');
    const idempotencySeed = agentHubIdempotencyKey;
    const batchId = `resource-batch-external-trigger-${compactSignalHubContractId(idempotencySeed)}`;
    const idempotencyKey = `resource-batch:external-trigger:${agentHubIdempotencyKey}`;
    const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(
      resourceRepository,
      workspaceId,
      idempotencyKey,
    );

    if (existingReceipt) {
      return {
        idempotentReplay: true as const,
        receipt: await recordResourceMutationReceiptReplay({
          batchId,
          now: now(),
          repository: resourceRepository,
          receipt: existingReceipt,
          workspaceId,
        }),
        workspaceId,
      };
    }

    const snapshot = await loadAgentRuntimeSnapshot(resourceRepository, store, workspaceId);
    const channel = snapshot.channels.find((candidate) => candidate.id === trigger.channelId);
    if (!channel) {
      return {
        error: `Channel ${trigger.channelId} was not found in workspace ${workspaceId}.`,
      } as const;
    }

    const selectedAgent = selectChannelContractAgent(snapshot, channel.id);
    const requestedAt = now();
    const executionRequest = buildAgentHubExecutionRequest({
      agentId: trigger.agentId ?? selectedAgent?.id ?? `external-agent-${channel.id}`,
      attachments: trigger.attachments,
      certaintyLevel: trigger.certaintyLevel,
      channel,
      excludeHistoryMessageIds: trigger.excludeHistoryMessageIds,
      injectedContext: trigger.injectedContext,
      message: trigger.message,
      now: requestedAt,
      requesterId: trigger.requesterId,
      scopeContext: trigger.scopeContext,
      snapshot,
      sourceEvent: trigger.sourceEvent,
      workspaceId,
    });

    if (agentHubBaseUrl && agentHubServiceJwt) {
      const outboundIdSuffix = compactSignalHubContractId(agentHubIdempotencyKey);
      const outboundRunId = `agent-run-agenthub-outbound-${outboundIdSuffix}`;
      const outboundOutboxId = `outbox-agent-run-agenthub-${outboundIdSuffix}`;
      const sourceEventRef = `source-event:${trigger.sourceEvent.sourceSystem}:${trigger.sourceEvent.type}${
        trigger.sourceEvent.sourceId ? `:${trigger.sourceEvent.sourceId}` : ''
      }`;
      const queuedAgentRun: AgentRuntimeRun = {
        id: outboundRunId,
        taskKind: 'discussion_intervention',
        actor: selectedAgent?.name ?? executionRequest.agentId,
        requestedBy: fallbackActor,
        status: 'queued',
        startedAt: requestedAt,
        channelId: channel.id,
        inputRefs: uniqueStrings([
          `agenthub-idempotency:${agentHubIdempotencyKey}`,
          `certainty:${trigger.certaintyLevel}`,
          sourceEventRef,
          ...trigger.sourceRefs,
        ]),
        outputRefs: [`workflow-outbox:${outboundOutboxId}`],
        outputSummary: trigger.message,
        auditEventId: `audit-agenthub-invocation-${outboundIdSuffix}`,
        riskLevel: trigger.certaintyLevel === 'high' ? 'L2' : trigger.certaintyLevel === 'medium' ? 'L1' : 'L0',
        approvalStatus: 'not_required',
      };
      const queuedOutboxItem: WorkflowOutboxItem = {
        attempts: 0,
        createdAt: requestedAt,
        id: outboundOutboxId,
        idempotencyKey: agentHubIdempotencyKey,
        kind: 'agent_run',
        maxAttempts: 3,
        nextAttemptAt: requestedAt,
        payload: {
          agentHubRequest: executionRequest,
          channelId: channel.id,
          certaintyLevel: trigger.certaintyLevel,
          requestedBy: fallbackActor,
          sourceEvent: trigger.sourceEvent,
          sourceRefs: trigger.sourceRefs,
        },
        sourceId: outboundRunId,
        sourceType: 'AgentRuntimeRun',
        status: 'queued',
        summary: `Queue AgentHub execution for ${channel.name}.`,
        targetSystem: 'agenthub',
        updatedAt: requestedAt,
      };
      const queuedAuditEvent: AuditEvent = {
        id: `audit-agenthub-invocation-${outboundIdSuffix}`,
        action: 'agent.invoked',
        actor: fallbackActor,
        targetId: outboundRunId,
        targetType: 'AgentInvocation',
        channelId: channel.id,
        summary: `${fallbackActor} 队列化 AgentHub 执行：${channel.name}`,
        createdAt: requestedAt,
        sourceRefs: uniqueStrings([`channel:${channel.id}`, ...trigger.sourceRefs]),
        metadata: {
          agentHubIdempotencyKey,
          agentId: executionRequest.agentId,
          certaintyLevel: trigger.certaintyLevel,
          sourceEvent: trigger.sourceEvent,
          workspaceId,
        },
      };
      const queuedPersistResult = await persistNexaosIntegrationResources({
        agentRuns: [queuedAgentRun],
        auditEvents: [queuedAuditEvent],
        batchId,
        idempotencyKey,
        operation: '队列化 AgentHub 执行',
        outboxItems: [queuedOutboxItem],
        repository: resourceRepository,
        startedAt: requestedAt,
        workspaceId,
      });
      const runningOutboxItem = transitionWorkflowOutboxItem(queuedOutboxItem, 'start', requestedAt);
      let response: Response;
      try {
        response = await agentHubFetchFn(`${agentHubBaseUrl}/api/executions`, {
          method: 'POST',
          headers: {
            authorization: `Bearer ${agentHubServiceJwt}`,
            'content-type': 'application/json',
            'idempotency-key': agentHubIdempotencyKey,
          },
          body: JSON.stringify(executionRequest),
        });
      } catch (error) {
        const completedAt = now();
        const errorMessage = error instanceof Error ? error.message : 'AgentHub execution request failed.';
        const failedOutboxItem = transitionWorkflowOutboxItem(
          runningOutboxItem,
          'fail',
          completedAt,
          errorMessage,
        );
        const failedAgentRun: AgentRuntimeRun = {
          ...queuedAgentRun,
          error: errorMessage,
          inputRefs: uniqueStrings([...queuedAgentRun.inputRefs, 'agenthub-network-error', 'agenthub-retryable:true']),
          status: 'queued',
        };
        const failurePersistResult = await persistNexaosIntegrationResources({
          agentRuns: [failedAgentRun],
          auditEvents: [queuedAuditEvent],
          batchId: `resource-batch-external-trigger-network-failure-${outboundIdSuffix}`,
          idempotencyKey: `resource-batch:external-trigger-network-failure:${workspaceId}:${outboundOutboxId}`,
          operation: '记录 AgentHub 执行网络失败',
          outboxItems: [failedOutboxItem],
          repository: resourceRepository,
          startedAt: completedAt,
          workspaceId,
        });

        return {
          agentRun: failedAgentRun,
          error: errorMessage,
          outboxItem: failedOutboxItem,
          receipt: failurePersistResult.receipt,
          retryable: true,
          queuedReceipt: queuedPersistResult.receipt,
          workspaceId,
        } as const;
      }
      const payload = await readRemoteJsonBody(response);
      const completedAt = now();

      if (!response.ok) {
        const retryable = response.status === 408 || response.status === 429 || response.status >= 500;
        const errorMessage = `AgentHub execution request failed with HTTP ${response.status}.`;
        const failedOutboxItem = transitionWorkflowOutboxItem(
          retryable ? runningOutboxItem : { ...runningOutboxItem, maxAttempts: 1 },
          'fail',
          completedAt,
          errorMessage,
        );
        const failedAgentRun: AgentRuntimeRun = {
          ...queuedAgentRun,
          ...(retryable ? {} : { completedAt }),
          error: errorMessage,
          inputRefs: uniqueStrings([
            ...queuedAgentRun.inputRefs,
            `agenthub-http-status:${response.status}`,
            `agenthub-retryable:${retryable ? 'true' : 'false'}`,
          ]),
          status: retryable ? 'queued' : 'failed',
        };
        const failurePersistResult = await persistNexaosIntegrationResources({
          agentRuns: [failedAgentRun],
          auditEvents: [queuedAuditEvent],
          batchId: `resource-batch-external-trigger-failure-${outboundIdSuffix}`,
          idempotencyKey: `resource-batch:external-trigger-failure:${workspaceId}:${outboundOutboxId}:${response.status}`,
          operation: retryable ? '记录 AgentHub 执行可重试失败' : '记录 AgentHub 执行死信失败',
          outboxItems: [failedOutboxItem],
          repository: resourceRepository,
          startedAt: completedAt,
          workspaceId,
        });

        return {
          agentRun: failedAgentRun,
          error: errorMessage,
          outboxItem: failedOutboxItem,
          receipt: failurePersistResult.receipt,
          responseBody: payload,
          retryable,
          queuedReceipt: queuedPersistResult.receipt,
          workspaceId,
        } as const;
      }

      const executionId = isRecord(payload)
        ? readOptionalString(payload.executionId) ?? readOptionalString(payload.id)
        : undefined;
      if (!executionId) {
        const errorMessage = 'AgentHub execution response is missing executionId.';
        const failedOutboxItem = transitionWorkflowOutboxItem(
          { ...runningOutboxItem, maxAttempts: 1 },
          'fail',
          completedAt,
          errorMessage,
        );
        const failedAgentRun: AgentRuntimeRun = {
          ...queuedAgentRun,
          completedAt,
          error: errorMessage,
          inputRefs: uniqueStrings([...queuedAgentRun.inputRefs, 'agenthub-retryable:false']),
          status: 'failed',
        };
        const failurePersistResult = await persistNexaosIntegrationResources({
          agentRuns: [failedAgentRun],
          auditEvents: [queuedAuditEvent],
          batchId: `resource-batch-external-trigger-malformed-${outboundIdSuffix}`,
          idempotencyKey: `resource-batch:external-trigger-malformed:${workspaceId}:${outboundOutboxId}`,
          operation: '记录 AgentHub 执行异常回执',
          outboxItems: [failedOutboxItem],
          repository: resourceRepository,
          startedAt: completedAt,
          workspaceId,
        });

        return {
          agentRun: failedAgentRun,
          error: errorMessage,
          outboxItem: failedOutboxItem,
          receipt: failurePersistResult.receipt,
          responseBody: payload,
          retryable: false,
          queuedReceipt: queuedPersistResult.receipt,
          workspaceId,
        } as const;
      }

      const succeededOutboxItem = {
        ...transitionWorkflowOutboxItem(runningOutboxItem, 'succeed', completedAt),
        payload: {
          ...runningOutboxItem.payload,
          agentHubExecutionId: executionId,
          agentHubResponse: payload,
          responseStatus: response.status,
        },
      };
      const agentRun: AgentRuntimeRun = {
        ...queuedAgentRun,
        status: 'queued',
        inputRefs: buildAgentHubRunInputRefs({
          certaintyLevel: trigger.certaintyLevel,
          executionId,
          sourceEvent: trigger.sourceEvent,
          sourceRefs: trigger.sourceRefs,
        }),
      };
      const auditEvent: AuditEvent = {
        ...queuedAuditEvent,
        action: 'agent.invoked',
        actor: fallbackActor,
        targetId: executionId,
        summary: `${fallbackActor} 触发 AgentHub 执行：${channel.name}`,
        metadata: {
          ...queuedAuditEvent.metadata,
          agentId: executionRequest.agentId,
          executionId,
        },
      };
      const persistResult = await persistNexaosIntegrationResources({
        agentRuns: [agentRun],
        auditEvents: [auditEvent],
        batchId: `resource-batch-external-trigger-success-${outboundIdSuffix}`,
        idempotencyKey: `resource-batch:external-trigger-success:${workspaceId}:${outboundOutboxId}:${executionId}`,
        operation: '记录 AgentHub 执行回执',
        outboxItems: [succeededOutboxItem],
        repository: resourceRepository,
        startedAt: completedAt,
        workspaceId,
      });

      return {
        agentRun,
        executionId,
        mode: 'agenthub' as const,
        outboxItem: succeededOutboxItem,
        queuedReceipt: queuedPersistResult.receipt,
        receipt: persistResult.receipt,
        request: executionRequest,
        workspaceId,
      };
    }

    const result = runCognitiveOsAgentRuntimeTask({
      actor: selectedAgent?.id,
      channelId: channel.id,
      kind: 'discussion_intervention',
      now: now(),
      requestedBy: fallbackActor,
      snapshot,
    });
    const localRun: AgentRuntimeRun = {
      ...result.agentRun,
      inputRefs: buildAgentHubRunInputRefs({
        certaintyLevel: trigger.certaintyLevel,
        executionId: result.agentRun.id,
        sourceEvent: trigger.sourceEvent,
        sourceRefs: trigger.sourceRefs,
      }),
      requestedBy: fallbackActor,
    };
    const persistedAuditEvent: AuditEvent = {
      ...result.auditEvent,
      action: 'agent.invoked',
      actor: fallbackActor,
      targetId: localRun.id,
      targetType: 'AgentInvocation',
      summary: `${fallbackActor} 通过本地 Agent facade 触发执行：${channel.name}`,
      sourceRefs: uniqueStrings([`channel:${channel.id}`, ...trigger.sourceRefs]),
      metadata: {
        certaintyLevel: trigger.certaintyLevel,
        sourceEvent: trigger.sourceEvent,
        workspaceId,
      },
    };
    const persistResult = await persistNexaosIntegrationResources({
      agentRuns: [localRun],
      auditEvents: [persistedAuditEvent],
      batchId,
      idempotencyKey,
      messages: result.createdMessages,
      operation: '触发本地 Agent facade 执行',
      repository: resourceRepository,
      startedAt: result.agentRun.startedAt,
      workspaceId,
    });

    return {
      agentRun: localRun,
      createdMessages: result.createdMessages,
      mode: 'local_fallback' as const,
      receipt: persistResult.receipt,
      workspaceId,
    };
  };
  const handleProjectManagementStatusCallback = async ({
    body,
    callback,
    request,
    workspaceId,
  }: {
    body: Record<string, unknown>;
    callback: ProjectManagementStatusCallback;
    request: Request;
    workspaceId: string;
  }) => {
    const authorization = await authorizeEnterpriseRequestAction({
      action: 'connector.sync_callback',
      body,
      idempotencyKey: callback.id,
      now: now(),
      options,
      repository: resourceRepository,
      request,
      resource: {
        id: callback.targetSystem,
        type: 'connector',
      },
      sourceRefs: [`project-package:${callback.projectPackageId}`, `external-project:${callback.externalProjectId}`],
      workspaceId,
    });

    if (authorization) {
      await persistEnterpriseAuthorizationAuditEvent({
        authorization,
        repository: resourceRepository,
        workspaceId: authorization.decision.workspaceId,
      });
      if (!authorization.decision.allowed) {
        return enterpriseForbiddenResponse(authorization);
      }
    }

    const snapshot = await loadProjectManagementStatusCallbackSnapshot(resourceRepository, store, workspaceId);
    const idea = snapshot.ideas.find(
      (item) => buildProjectInitiationPackage(item).packageId === callback.projectPackageId,
    );

    if (!idea) {
      return jsonResponse({ error: `Project package ${callback.projectPackageId} was not found.` }, 404);
    }

    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: snapshot.projectStatuses[idea.id] ?? buildProjectInitiationPackage(idea).status,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const generatedWorkOrders = buildProductionWorkOrders(pipeline);
    const productionWorkOrders = generatedWorkOrders.map(
      (workOrder) => snapshot.workOrderOverrides[workOrder.id] ?? workOrder,
    );
    const result = applyProjectManagementStatusCallback({
      actor: resolveCommandActor({
        authorization,
        body,
        fallback: `${callback.targetSystem}-webhook`,
        options,
        request,
      }),
      callback,
      connectorJobs: snapshot.connectorJobs,
      connectorRequests: snapshot.connectorRequests,
      handoffStatuses: snapshot.handoffStatuses,
      ideaRows: snapshot.ideas,
      productionWorkOrders,
      projectPackage,
      workOrderOverrides: snapshot.workOrderOverrides,
    });

    try {
      const persistResult = await persistProjectManagementStatusCallbackResources({
        callback,
        repository: resourceRepository,
        result,
        snapshot,
        workspaceId,
      });
      const updatedSnapshot =
        persistResult.idempotentReplay
          ? snapshot
          : {
              ...snapshot,
              ...normalizeWorkflowPatchForSnapshot(result.patch),
              auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
            };

      return jsonResponse({
        snapshot: updatedSnapshot,
        auditEvent: result.auditEvent,
        callback,
        effects: result.effects,
        idempotentReplay: persistResult.idempotentReplay || undefined,
        outboxItems: [],
        receipt: persistResult.receipt,
      });
    } catch (error) {
      if (error instanceof BackendResourceMutationBatchError) {
        await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

        return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
      }

      return jsonResponse(
        { error: error instanceof Error ? error.message : 'Project management status callback failed.' },
        400,
      );
    }
  };

  return {
    handle: async (request) => {
      const url = new URL(request.url);
      const { pathname } = url;

      if (request.method === 'GET' && pathname === '/api/health') {
        return jsonResponse({
          status: 'ok',
          resourceRepository: {
            mode: options.resourceRepository ? 'resource_repository' : 'snapshot',
          },
          productionMigrations: buildPostgresProductionMigrations().map(({ id, description }) => ({
            id,
            description,
          })),
        });
      }

      if (request.method === 'GET' && pathname === '/api/readiness') {
        return jsonResponse(buildBackendReadiness(options));
      }

      if (request.method === 'GET' && pathname === '/api/contracts/cognitive-os') {
        return jsonResponse(buildCognitiveOsApiContract(now()));
      }

      const auditExportMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/audit\/export$/);
      if (auditExportMatch && request.method === 'GET') {
        const workspaceId = auditExportMatch[1];
        const requestNow = now();
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'audit.export',
          body: undefined,
          idempotencyKey: request.headers.get('idempotency-key') ?? `audit-export:${workspaceId}:${requestNow}`,
          now: requestNow,
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: `audit-export:${workspaceId}`,
            type: 'audit',
          },
          sourceRefs: [`audit-export:${workspaceId}`],
          workspaceId,
        });

        await persistEnterpriseAuthorizationAuditEvent({
          authorization,
          repository: resourceRepository,
          workspaceId,
        });

        if (authorization && !authorization.decision.allowed) {
          return enterpriseForbiddenResponse(authorization);
        }

        const identity = readEnterpriseRequestIdentity(request, undefined, {
          enterpriseRequired: false,
        });
        const auditExport = paginateAuditEventsForExportRequest(
          await resourceRepository.list(workspaceId, 'audit_events'),
          url,
        );

        return jsonResponse({
          schemaVersion: 'cognitive-os.audit-export.v1',
          exportedAt: requestNow,
          exportedBy: authorization?.decision.actorId ?? identity.actor ?? 'anonymous',
          format: 'json',
          tenantId: options.enterpriseAccess?.tenantId,
          workspaceId,
          authorizationDecision: authorization?.decision,
          eventCount: auditExport.events.length,
          events: auditExport.events,
          pagination: auditExport.pagination,
        });
      }

      const searchAnswerMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/search\/answer$/);
      if (searchAnswerMatch && request.method === 'POST') {
        const workspaceId = searchAnswerMatch[1];
        const body = await readJsonBody<Record<string, unknown>>(request);

        if (!isRecord(body) || typeof body.query !== 'string' || !body.query.trim()) {
          return jsonResponse({ error: 'SignalHub search answer query is required.' }, 400);
        }

        const selectedChannelId =
          typeof body.selectedChannelId === 'string' && body.selectedChannelId.trim()
            ? body.selectedChannelId.trim()
            : undefined;
        const requestedVisibleChannelIds = uniqueStrings([
          ...(Array.isArray(body.visibleChannelIds)
            ? body.visibleChannelIds
                .filter((item): item is string => typeof item === 'string')
                .map((item) => item.trim())
            : []),
          ...(selectedChannelId ? [selectedChannelId] : []),
        ]);

        if (requestedVisibleChannelIds.length === 0) {
          return jsonResponse({ error: 'SignalHub search answer visibleChannelIds is required.' }, 400);
        }

        const query = body.query.trim();
        const requestNow = now();
        const snapshot = await loadSignalHubSearchAnswerSnapshot(resourceRepository, store, workspaceId);
        const { authorizations, effectiveVisibleChannelIds } = await resolveSearchAnswerVisibleChannelIds({
          body,
          channelIds: snapshot.channels.map((channel) => channel.id),
          now: requestNow,
          options,
          query,
          repository: resourceRepository,
          request,
          requestedVisibleChannelIds,
          workspaceId,
        });

        await persistEnterpriseAuthorizationAuditEvents({
          authorizations,
          repository: resourceRepository,
          workspaceId,
        });

        const deniedAuthorization = authorizations.find((authorization) => !authorization.decision.allowed);
        if (options.enterpriseAccess && effectiveVisibleChannelIds.length === 0) {
          return deniedAuthorization
            ? enterpriseForbiddenResponse(deniedAuthorization)
            : jsonResponse({ error: 'No authorized search channels are available.' }, 403);
        }

        const maxResults =
          typeof body.maxResults === 'number'
            ? body.maxResults
            : typeof body.maxResults === 'string'
              ? Number(body.maxResults)
              : undefined;
        const actorId =
          authorizations.find((authorization) => authorization.decision.allowed)?.decision.actorId ??
          readBodyActor(body) ??
          'SignalHub Search API';

        return jsonResponse(
          buildSignalHubSearchAnswerReadModel({
            actorId,
            effectiveVisibleChannelIds,
            maxResults,
            now: requestNow,
            query,
            requestedVisibleChannelIds,
            selectedChannelId:
              selectedChannelId && effectiveVisibleChannelIds.includes(selectedChannelId)
                ? selectedChannelId
                : undefined,
            snapshot,
          }),
        );
      }

      const knowledgeIntegrationQueryMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/knowledge-integration\/query$/,
      );
      if (knowledgeIntegrationQueryMatch && request.method === 'POST') {
        const workspaceId = knowledgeIntegrationQueryMatch[1];
        const body = await readJsonBody<Record<string, unknown>>(request);

        if (!isRecord(body) || typeof body.query !== 'string' || !body.query.trim()) {
          return jsonResponse({ error: 'Knowledge integration query is required.' }, 400);
        }

        if (body.mode !== undefined && !isKnowledgeIntegrationQueryMode(body.mode)) {
          return jsonResponse({ error: 'Knowledge integration query mode must be search, ask, or both.' }, 400);
        }

        if (
          body.maxItems !== undefined &&
          (typeof body.maxItems !== 'number' || !Number.isFinite(body.maxItems) || body.maxItems <= 0)
        ) {
          return jsonResponse({ error: 'Knowledge integration maxItems must be a positive number.' }, 400);
        }

        const channelId = typeof body.channelId === 'string' ? body.channelId : undefined;
        const ideaId = typeof body.ideaId === 'string' ? body.ideaId : undefined;
        const projectPackageId = typeof body.projectPackageId === 'string' ? body.projectPackageId : undefined;
        const mode = body.mode ?? 'both';
        const maxItems = body.maxItems;
        const scopeId = channelId ?? ideaId ?? projectPackageId ?? workspaceId;
        const sourceRefs = [
          channelId ? `channel:${channelId}` : undefined,
          ideaId ? `idea:${ideaId}` : undefined,
          projectPackageId ? `project_package:${projectPackageId}` : undefined,
          'knowledge-integration:query',
        ].filter((ref): ref is string => typeof ref === 'string');
        const idempotencyKey =
          request.headers.get('idempotency-key') ?? `knowledge-query:${workspaceId}:${scopeId}:${compactResourceBatchId(body.query)}`;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'knowledge.query',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            ...(channelId ? { channelId } : {}),
            id: `knowledge-query:${scopeId}`,
            type: 'knowledge_interaction',
          },
          sourceRefs,
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const baseUrl = options.knowledgeIntegration?.baseUrl?.trim();
        if (!baseUrl) {
          return jsonResponse({ error: 'Knowledge integration base URL is not configured.' }, 503);
        }

        const client = createKnowledgeIntegrationApiClient({
          auth: options.knowledgeIntegration?.auth,
          baseUrl,
          ...(options.knowledgeIntegration?.fetchFn ? { fetchFn: options.knowledgeIntegration.fetchFn } : {}),
        });

        try {
          const result = await client.query({
            ...(maxItems !== undefined ? { maxItems } : {}),
            mode,
            query: body.query,
          });
          const actor = resolveCommandActor({
            authorization,
            body,
            fallback: 'knowledge-query-user',
            options,
            request,
          });
          const completedAt = now();
          const queryRecordId = `knowledge-query-${compactResourceBatchId(scopeId)}-${compactResourceBatchId(completedAt)}`;
          const queryAuditId = `audit-${queryRecordId}`;
          const interactionRecord: KnowledgeInteractionRecord = {
            channelId,
            createdAt: completedAt,
            direction: 'cognitive_os_to_knowledge',
            id: queryRecordId,
            knowledgeBaseRef: 'external-knowledge-integration',
            ontologyRefs: [],
            sourceRefs,
            status: 'synced',
            summary: `Knowledge integration query: ${body.query}`,
            updatedAt: completedAt,
          };
          const auditEvent: AuditEvent = {
            actor,
            createdAt: completedAt,
            id: queryAuditId,
            metadata: {
              ...(channelId ? { channelId } : {}),
              ...(ideaId ? { ideaId } : {}),
              ...(projectPackageId ? { projectPackageId } : {}),
              interactionRecordId: interactionRecord.id,
              idempotencyKey,
              knowledgeQueryMode: mode,
              ...(maxItems !== undefined ? { maxItems } : {}),
              sourceRefs,
            },
            summary: `${actor} queried knowledge platform for "${body.query}".`,
            targetId: interactionRecord.id,
            targetType: 'KnowledgeInteractionRecord',
            action: 'knowledge.query_requested',
          };

          await resourceRepository.upsert(workspaceId, 'knowledge_interaction_records', interactionRecord);
          await resourceRepository.upsert(workspaceId, 'audit_events', auditEvent);

          return jsonResponse({
            auditEvent,
            interactionRecord,
            query: {
              ...(channelId ? { channelId } : {}),
              ...(ideaId ? { ideaId } : {}),
              ...(projectPackageId ? { projectPackageId } : {}),
              ...(maxItems !== undefined ? { maxItems } : {}),
              mode,
              query: body.query,
            },
            result,
          });
        } catch (error) {
          return jsonResponse(
            {
              error: error instanceof Error ? error.message : 'Knowledge integration query failed.',
            },
            502,
          );
        }
      }

      const ontoCoreResolveMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/ontocore\/resolve$/);
      if (ontoCoreResolveMatch && request.method === 'POST') {
        const workspaceId = ontoCoreResolveMatch[1];
        const body = await readJsonBody<Record<string, unknown>>(request);

        if (!isRecord(body)) {
          return jsonResponse({ error: 'OntoCore resolve payload is required.' }, 400);
        }

        const requestedRids = toSignalHubStringArray(body.rids);
        const rids =
          requestedRids.length > 0 ? requestedRids : extractOntoCoreRids(toSignalHubStringArray(body.sourceRefs));
        const idempotencyKey =
          request.headers.get('idempotency-key') ??
          `ontocore-resolve:${workspaceId}:${compactResourceBatchId(rids.join(','))}`;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'knowledge.query',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: `ontocore-resolve:${workspaceId}`,
            type: 'knowledge_interaction',
          },
          sourceRefs: rids.map((rid) => `ontocore:${rid}`),
          workspaceId,
        });

        if (authorization && !authorization.decision.allowed) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          return enterpriseForbiddenResponse(authorization);
        }

        // 转发终端用户身份，让 OntoCore 执行 per-user CBAC（marking dominance / org filtering），
        // 而非 SignalHub 服务身份。
        const requestIdentity = readEnterpriseRequestIdentity(request, body);
        const roles = toSignalHubStringArray(body.roles);
        const markingRids = toSignalHubStringArray(body.markingRids);
        const organizationRids = toSignalHubStringArray(body.organizationRids);
        const callerIdentity: OntoCoreCallerIdentity = {
          ...(requestIdentity.actor ? { userId: requestIdentity.actor } : {}),
          ...(roles.length > 0 ? { roles } : {}),
          ...(markingRids.length > 0 ? { markingRids } : {}),
          ...(organizationRids.length > 0 ? { organizationRids } : {}),
        };

        const client = createOntoCoreClient({
          ...(options.ontocore?.baseUrl !== undefined ? { baseUrl: options.ontocore.baseUrl } : {}),
          ...(options.ontocore?.serviceToken !== undefined ? { serviceToken: options.ontocore.serviceToken } : {}),
          ...(options.ontocore?.fetchFn ? { fetchFn: options.ontocore.fetchFn } : {}),
        });

        // resolveRefs 自身对未配置 / 出错优雅降级（configured:false 或 error + 全 notFound），
        // 因此恒返回 200，让前端据 configured/notFound 纯角标或降级卡，而非硬 503 阻塞渲染。
        const result = await client.resolveRefs(rids, callerIdentity);
        return jsonResponse(result);
      }

      const contextSignalCreateMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/context\/signals$/);
      if (contextSignalCreateMatch && request.method === 'POST') {
        const workspaceId = contextSignalCreateMatch[1];
        const body = await readJsonBody<Record<string, unknown>>(request);

        if (!isRecord(body)) {
          return jsonResponse({ error: 'Context signal payload is required.' }, 400);
        }

        const actorId = typeof body.actorId === 'string' ? body.actorId.trim() : '';
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
        const sourceRefs = toSignalHubStringArray(body.sourceRefs);
        const severity = contextSignalSeverities.has(body.severity as ContextSignalSeverity)
          ? (body.severity as ContextSignalSeverity)
          : 'info';

        if (!actorId || !title || !summary || sourceRefs.length === 0) {
          return jsonResponse({ error: 'actorId, title, summary and sourceRefs are required.' }, 400);
        }

        const snapshot = await store.getSnapshot(workspaceId);
        const channelId = typeof body.channelId === 'string' && body.channelId.trim() ? body.channelId.trim() : undefined;

        if (channelId && !snapshot.channels.some((channel) => channel.id === channelId)) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        const idempotencyKey = signalHubIdempotencyKey({
          body,
          fallback: `context-signal:${workspaceId}:${actorId}:${title}`,
          request,
        });
        const existingRecord = snapshot.contextSignals.find((record) => record.idempotencyKey === idempotencyKey);

        if (existingRecord) {
          return jsonResponse({
            auditEvent: snapshot.auditEvents.find((event) => event.targetId === existingRecord.id) ??
              signalHubLocalAuditEvent({
                action: 'context_signal.received',
                actor: signalHubActorName(snapshot, actorId),
                createdAt: existingRecord.createdAt,
                metadata: { idempotencyKey },
                sourceRefs: existingRecord.sourceRefs,
                summary: `${signalHubActorName(snapshot, actorId)} recorded context signal ${existingRecord.title}.`,
                targetId: existingRecord.id,
                targetType: 'ContextSignalProjection',
              }),
            idempotentReplay: true,
            receipt: signalHubLocalReceipt(existingRecord.id, idempotencyKey),
            record: existingRecord,
            snapshot,
          });
        }

        const eventTime = now();
        const record: ContextSignalProjection = {
          actorId,
          ...(channelId ? { channelId } : {}),
          createdAt: eventTime,
          id: `context-signal-${compactSignalHubContractId(idempotencyKey)}`,
          idempotencyKey,
          ...(optionalRecordMetadata(body.metadata) ? { metadata: optionalRecordMetadata(body.metadata) } : {}),
          severity,
          sourceRefs,
          status: 'received',
          summary,
          title,
        };
        const auditEvent = signalHubLocalAuditEvent({
          action: 'context_signal.received',
          actor: signalHubActorName(snapshot, actorId),
          createdAt: eventTime,
          metadata: {
            ...(channelId ? { channelId } : {}),
            idempotencyKey,
            severity,
          },
          sourceRefs,
          summary: `${signalHubActorName(snapshot, actorId)} recorded context signal ${title}.`,
          targetId: record.id,
          targetType: 'ContextSignalProjection',
        });
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
          contextSignals: [record, ...snapshot.contextSignals.filter((candidate) => candidate.id !== record.id)],
        });

        return jsonResponse({
          auditEvent,
          receipt: signalHubLocalReceipt(record.id, idempotencyKey),
          record,
          snapshot: nextSnapshot,
        });
      }

      const contextSnapshotCreateMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/context\/snapshots$/);
      if (contextSnapshotCreateMatch && request.method === 'POST') {
        const workspaceId = contextSnapshotCreateMatch[1];
        const body = await readJsonBody<Record<string, unknown>>(request);

        if (!isRecord(body)) {
          return jsonResponse({ error: 'Context snapshot payload is required.' }, 400);
        }

        const actorId = typeof body.actorId === 'string' ? body.actorId.trim() : '';
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
        const sourceRefs = toSignalHubStringArray(body.sourceRefs);

        if (!actorId || !title || !summary || sourceRefs.length === 0) {
          return jsonResponse({ error: 'actorId, title, summary and sourceRefs are required.' }, 400);
        }

        const snapshot = await store.getSnapshot(workspaceId);
        const channelId = typeof body.channelId === 'string' && body.channelId.trim() ? body.channelId.trim() : undefined;

        if (channelId && !snapshot.channels.some((channel) => channel.id === channelId)) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        const idempotencyKey = signalHubIdempotencyKey({
          body,
          fallback: `context-snapshot:${workspaceId}:${actorId}:${title}`,
          request,
        });
        const existingRecord = snapshot.contextSnapshots.find((record) => record.idempotencyKey === idempotencyKey);

        if (existingRecord) {
          return jsonResponse({
            auditEvent: snapshot.auditEvents.find((event) => event.targetId === existingRecord.id) ??
              signalHubLocalAuditEvent({
                action: 'context_snapshot.created',
                actor: signalHubActorName(snapshot, actorId),
                createdAt: existingRecord.createdAt,
                metadata: { idempotencyKey },
                sourceRefs: existingRecord.sourceRefs,
                summary: `${signalHubActorName(snapshot, actorId)} created context snapshot ${existingRecord.title}.`,
                targetId: existingRecord.id,
                targetType: 'ContextSnapshotProjection',
              }),
            idempotentReplay: true,
            receipt: signalHubLocalReceipt(existingRecord.id, idempotencyKey),
            record: existingRecord,
            snapshot,
          });
        }

        const eventTime = now();
        const record: ContextSnapshotProjection = {
          actorId,
          ...(channelId ? { channelId } : {}),
          contextRefs: toSignalHubStringArray(body.contextRefs),
          createdAt: eventTime,
          id: `context-snapshot-${compactSignalHubContractId(idempotencyKey)}`,
          idempotencyKey,
          ...(optionalRecordMetadata(body.metadata) ? { metadata: optionalRecordMetadata(body.metadata) } : {}),
          sourceRefs,
          status: 'created',
          summary,
          title,
        };
        const auditEvent = signalHubLocalAuditEvent({
          action: 'context_snapshot.created',
          actor: signalHubActorName(snapshot, actorId),
          createdAt: eventTime,
          metadata: {
            ...(channelId ? { channelId } : {}),
            contextRefs: record.contextRefs,
            idempotencyKey,
          },
          sourceRefs,
          summary: `${signalHubActorName(snapshot, actorId)} created context snapshot ${title}.`,
          targetId: record.id,
          targetType: 'ContextSnapshotProjection',
        });
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
          contextSnapshots: [record, ...snapshot.contextSnapshots.filter((candidate) => candidate.id !== record.id)],
        });

        return jsonResponse({
          auditEvent,
          receipt: signalHubLocalReceipt(record.id, idempotencyKey),
          record,
          snapshot: nextSnapshot,
        });
      }

      const agentFeedbackCreateMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/agents\/([^/]+)\/feedback$/);
      if (agentFeedbackCreateMatch && request.method === 'POST') {
        const [workspaceId, encodedAgentId] = [agentFeedbackCreateMatch[1], agentFeedbackCreateMatch[2]];
        const agentId = decodeURIComponent(encodedAgentId);
        const body = await readJsonBody<Record<string, unknown>>(request);

        if (!isRecord(body)) {
          return jsonResponse({ error: 'Agent feedback payload is required.' }, 400);
        }

        const actorId = typeof body.actorId === 'string' ? body.actorId.trim() : '';
        const outputId = typeof body.outputId === 'string' ? body.outputId.trim() : '';
        const sourceRefs = toSignalHubStringArray(body.sourceRefs);
        const rating = body.rating as AgentFeedbackRating;

        if (!actorId || !outputId || !agentFeedbackRatings.has(rating) || sourceRefs.length === 0) {
          return jsonResponse({ error: 'actorId, outputId, rating and sourceRefs are required.' }, 400);
        }

        const snapshot = await store.getSnapshot(workspaceId);
        const idempotencyKey = signalHubIdempotencyKey({
          body,
          fallback: `agent-feedback:${workspaceId}:${agentId}:${actorId}:${outputId}`,
          request,
        });
        const existingFeedback = snapshot.agentFeedbackRecords.find((record) => record.idempotencyKey === idempotencyKey);

        if (existingFeedback) {
          return jsonResponse({
            auditEvent: snapshot.auditEvents.find((event) => event.targetId === existingFeedback.id) ??
              signalHubLocalAuditEvent({
                action: 'agent.output.evaluated',
                actor: signalHubActorName(snapshot, actorId),
                createdAt: existingFeedback.submittedAt,
                metadata: { agentId, idempotencyKey },
                sourceRefs: existingFeedback.sourceRefs,
                summary: `${signalHubActorName(snapshot, actorId)} evaluated Agent output ${outputId}.`,
                targetId: existingFeedback.id,
                targetType: 'AgentFeedbackRecord',
              }),
            feedback: existingFeedback,
            idempotentReplay: true,
            receipt: signalHubLocalReceipt(existingFeedback.id, idempotencyKey),
            snapshot,
          });
        }

        const eventTime = now();
        const feedback: AgentFeedbackRecord = {
          actorId,
          agentId,
          ...(typeof body.critique === 'string' && body.critique.trim() ? { critique: body.critique.trim() } : {}),
          id: `agent-feedback-${compactSignalHubContractId(idempotencyKey)}`,
          idempotencyKey,
          ...(typeof body.improvementSuggestion === 'string' && body.improvementSuggestion.trim()
            ? { improvementSuggestion: body.improvementSuggestion.trim() }
            : {}),
          outputId,
          rating,
          ...(typeof body.sessionId === 'string' && body.sessionId.trim() ? { sessionId: body.sessionId.trim() } : {}),
          sourceRefs,
          status: 'recorded',
          submittedAt: eventTime,
        };
        const auditEvent = signalHubLocalAuditEvent({
          action: 'agent.output.evaluated',
          actor: signalHubActorName(snapshot, actorId),
          createdAt: eventTime,
          metadata: {
            agentId,
            idempotencyKey,
            outputId,
            rating,
          },
          sourceRefs,
          summary: `${signalHubActorName(snapshot, actorId)} evaluated Agent output ${outputId}.`,
          targetId: feedback.id,
          targetType: 'AgentFeedbackRecord',
        });
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          agentFeedbackRecords: [
            feedback,
            ...snapshot.agentFeedbackRecords.filter((candidate) => candidate.id !== feedback.id),
          ],
          auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
        });

        return jsonResponse({
          auditEvent,
          feedback,
          receipt: signalHubLocalReceipt(feedback.id, idempotencyKey),
          snapshot: nextSnapshot,
        });
      }

      const agentRecommendationCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/agents\/([^/]+)\/recommendations$/,
      );
      if (agentRecommendationCreateMatch && request.method === 'POST') {
        const [workspaceId, encodedAgentId] = [
          agentRecommendationCreateMatch[1],
          agentRecommendationCreateMatch[2],
        ];
        const agentId = decodeURIComponent(encodedAgentId);
        const body = await readJsonBody<Record<string, unknown>>(request);

        if (!isRecord(body) || !isRecord(body.targetScope)) {
          return jsonResponse({ error: 'Agent recommendation payload and targetScope are required.' }, 400);
        }

        const actorId = typeof body.actorId === 'string' ? body.actorId.trim() : '';
        const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
        const sourceRefs = toSignalHubStringArray(body.sourceRefs);
        const confidence = typeof body.confidence === 'number' && Number.isFinite(body.confidence) ? body.confidence : NaN;
        const targetScope = {
          channelIds: toSignalHubStringArray(body.targetScope.channelIds),
          ...(toSignalHubStringArray(body.targetScope.roleIds).length > 0
            ? { roleIds: toSignalHubStringArray(body.targetScope.roleIds) }
            : {}),
          topicContext: toSignalHubStringArray(body.targetScope.topicContext),
        };

        if (!actorId || !reason || sourceRefs.length === 0 || !Number.isFinite(confidence)) {
          return jsonResponse({ error: 'actorId, reason, confidence and sourceRefs are required.' }, 400);
        }

        const snapshot = await store.getSnapshot(workspaceId);
        const idempotencyKey = signalHubIdempotencyKey({
          body,
          fallback: `agent-recommendation:${workspaceId}:${agentId}:${actorId}:${reason}`,
          request,
        });
        const existingRecommendation = snapshot.agentRecommendationProposals.find(
          (record) => record.idempotencyKey === idempotencyKey,
        );

        if (existingRecommendation) {
          return jsonResponse({
            auditEvent: snapshot.auditEvents.find((event) => event.targetId === existingRecommendation.id) ??
              signalHubLocalAuditEvent({
                action: 'agent.recommended',
                actor: signalHubActorName(snapshot, actorId),
                createdAt: existingRecommendation.createdAt,
                metadata: { agentId, idempotencyKey },
                sourceRefs: existingRecommendation.sourceRefs,
                summary: `${signalHubActorName(snapshot, actorId)} recommended Agent ${agentId}.`,
                targetId: existingRecommendation.id,
                targetType: 'AgentRecommendationProposal',
              }),
            idempotentReplay: true,
            receipt: signalHubLocalReceipt(existingRecommendation.id, idempotencyKey),
            recommendation: existingRecommendation,
            snapshot,
          });
        }

        const eventTime = now();
        const recommendation: AgentRecommendationProposal = {
          actorId,
          agentId,
          confidence: Math.max(0, Math.min(1, confidence)),
          createdAt: eventTime,
          id: `agent-recommendation-${compactSignalHubContractId(idempotencyKey)}`,
          idempotencyKey,
          reason,
          sourceRefs,
          status: 'candidate',
          targetScope,
        };
        const auditEvent = signalHubLocalAuditEvent({
          action: 'agent.recommended',
          actor: signalHubActorName(snapshot, actorId),
          createdAt: eventTime,
          metadata: {
            agentId,
            confidence: recommendation.confidence,
            idempotencyKey,
            targetScope,
          },
          sourceRefs,
          summary: `${signalHubActorName(snapshot, actorId)} recommended Agent ${agentId}.`,
          targetId: recommendation.id,
          targetType: 'AgentRecommendationProposal',
        });
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          agentRecommendationProposals: [
            recommendation,
            ...snapshot.agentRecommendationProposals.filter((candidate) => candidate.id !== recommendation.id),
          ],
          auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
        });

        return jsonResponse({
          auditEvent,
          receipt: signalHubLocalReceipt(recommendation.id, idempotencyKey),
          recommendation,
          snapshot: nextSnapshot,
        });
      }

      const personalAgentDraftCreateMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/personal-agent-drafts$/);
      if (personalAgentDraftCreateMatch && request.method === 'POST') {
        const workspaceId = personalAgentDraftCreateMatch[1];
        const body = await readJsonBody<Record<string, unknown>>(request);

        if (!isRecord(body) || !isChannelWorkflowContextScope(body.contextScope) || !Array.isArray(body.nodes)) {
          return jsonResponse({ error: 'Personal Agent draft payload requires contextScope and nodes.' }, 400);
        }

        const actorId = typeof body.actorId === 'string' ? body.actorId.trim() : '';
        const channelId = typeof body.channelId === 'string' ? body.channelId.trim() : '';
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const trigger = typeof body.trigger === 'string' ? body.trigger.trim() : '';

        if (!actorId || !channelId || !title || !trigger) {
          return jsonResponse({ error: 'actorId, channelId, title and trigger are required.' }, 400);
        }

        const snapshot = await store.getSnapshot(workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find((member) => member.id === actorId && member.channelId === channelId);

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const idempotencyKey = signalHubIdempotencyKey({
          body,
          fallback: `personal-agent-draft:${workspaceId}:${channelId}:${actorId}:${title}`,
          request,
        });
        const existingDraftAudit = snapshot.auditEvents.find(
          (event) =>
            event.action === 'personal_agent.draft_created' &&
            event.metadata?.idempotencyKey === idempotencyKey,
        );
        const existingDraft = existingDraftAudit
          ? snapshot.personalAgentWorkflowDrafts.find((draft) => draft.id === existingDraftAudit.targetId)
          : undefined;

        if (existingDraft && existingDraftAudit) {
          return jsonResponse({
            auditEvent: existingDraftAudit,
            draft: existingDraft,
            idempotentReplay: true,
            receipt: signalHubLocalReceipt(existingDraft.id, idempotencyKey),
            snapshot,
            validationErrors: [],
          });
        }

        const eventTime = now();
        const result = buildPersonalAgentWorkflowDraftSave({
          actor,
          channel,
          contextScope: body.contextScope,
          existingDrafts: snapshot.personalAgentWorkflowDrafts,
          nodes: body.nodes as PersonalAgentWorkflowDraftNode[],
          now: eventTime,
          requestedStatus: body.requestedStatus === 'submitted' ? 'submitted' : 'draft',
          title,
          trigger,
        });
        const auditEvent: AuditEvent = withAuditSourceRefs(
          {
            ...result.auditEvent,
            metadata: {
              ...result.auditEvent.metadata,
              idempotencyKey,
            },
          },
          result.draft.sourceRefs,
        );
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
          personalAgentWorkflowDrafts: [
            result.draft,
            ...snapshot.personalAgentWorkflowDrafts.filter((draft) => draft.id !== result.draft.id),
          ],
        });

        return jsonResponse({
          auditEvent,
          draft: result.draft,
          receipt: signalHubLocalReceipt(result.draft.id, idempotencyKey),
          snapshot: nextSnapshot,
          validationErrors: result.validationErrors,
        });
      }

      const personalAgentDraftSubmissionMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/personal-agent-drafts\/([^/]+)\/submissions$/,
      );
      if (personalAgentDraftSubmissionMatch && request.method === 'POST') {
        const [workspaceId, encodedDraftId] = [
          personalAgentDraftSubmissionMatch[1],
          personalAgentDraftSubmissionMatch[2],
        ];
        const draftId = decodeURIComponent(encodedDraftId);
        const body = await readJsonBody<Record<string, unknown>>(request);

        if (!isRecord(body)) {
          return jsonResponse({ error: 'Personal Agent draft submission payload is required.' }, 400);
        }

        const actorId = typeof body.actorId === 'string' ? body.actorId.trim() : '';

        if (!actorId) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        const snapshot = await store.getSnapshot(workspaceId);
        const draft = snapshot.personalAgentWorkflowDrafts.find((item) => item.id === draftId);

        if (!draft) {
          return jsonResponse({ error: `Personal Agent draft ${draftId} was not found.` }, 404);
        }

        const idempotencyKey = signalHubIdempotencyKey({
          body,
          fallback: `personal-agent-submit:${workspaceId}:${draftId}:${actorId}`,
          request,
        });
        const existingReceipt = snapshot.personalAgentSubmissionReceipts.find(
          (receipt) => receipt.idempotencyKey === idempotencyKey,
        );

        if (existingReceipt) {
          return jsonResponse({
            auditEvent: snapshot.auditEvents.find((event) => event.targetId === existingReceipt.id) ??
              signalHubLocalAuditEvent({
                action: 'personal_agent.submitted',
                actor: signalHubActorName(snapshot, actorId),
                createdAt: existingReceipt.submittedAt,
                metadata: {
                  draftId,
                  externalSystem: existingReceipt.externalSystem,
                  idempotencyKey,
                  status: existingReceipt.status,
                },
                sourceRefs: existingReceipt.sourceRefs,
                summary: `${signalHubActorName(snapshot, actorId)} submitted personal Agent draft ${draft.title}.`,
                targetId: existingReceipt.id,
                targetType: 'PersonalAgentWorkflowDraftSubmission',
              }),
            idempotentReplay: true,
            receipt: existingReceipt,
            snapshot,
          });
        }

        const eventTime = now();
        const receipt: PersonalAgentWorkflowDraftSubmissionReceipt = {
          actorId,
          draftId,
          ...(typeof body.externalRecordId === 'string' && body.externalRecordId.trim()
            ? { externalRecordId: body.externalRecordId.trim() }
            : {}),
          externalSystem: 'agent-management',
          id: `personal-agent-submission-${compactSignalHubContractId(idempotencyKey)}`,
          idempotencyKey,
          ...(typeof body.note === 'string' && body.note.trim() ? { note: body.note.trim() } : {}),
          receiptId: `personal-agent-submission-${compactSignalHubContractId(idempotencyKey)}`,
          sourceRefs: uniqueStrings([`personal-agent-draft:${draft.id}`, ...draft.sourceRefs]),
          status: 'submitted_to_agent_management',
          submittedAt: eventTime,
        };
        const auditEvent = signalHubLocalAuditEvent({
          action: 'personal_agent.submitted',
          actor: signalHubActorName(snapshot, actorId),
          createdAt: eventTime,
          metadata: {
            draftId,
            externalSystem: receipt.externalSystem,
            idempotencyKey,
            status: receipt.status,
          },
          sourceRefs: receipt.sourceRefs,
          summary: `${signalHubActorName(snapshot, actorId)} submitted personal Agent draft ${draft.title}.`,
          targetId: receipt.id,
          targetType: 'PersonalAgentWorkflowDraftSubmission',
        });
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
          personalAgentSubmissionReceipts: [
            receipt,
            ...snapshot.personalAgentSubmissionReceipts.filter((candidate) => candidate.id !== receipt.id),
          ],
        });

        return jsonResponse({
          auditEvent,
          receipt,
          snapshot: nextSnapshot,
        });
      }

      const snapshotMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/snapshot$/);
      if (snapshotMatch && request.method === 'GET') {
        const workspaceId = snapshotMatch[1];
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'audit.read',
          body: undefined,
          idempotencyKey: `snapshot-read:${workspaceId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: `snapshot:${workspaceId}`,
            type: 'audit',
          },
          sourceRefs: [`workspace:${workspaceId}`, 'snapshot'],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        return jsonResponse(await store.getSnapshot(workspaceId));
      }
      if (snapshotMatch && request.method === 'PUT') {
        const body = await readJsonBody<Parameters<WorkspaceStore['putSnapshot']>[1]>(request);
        const workspaceId = snapshotMatch[1];

        if (!body) {
          return jsonResponse({ error: 'Snapshot body is required.' }, 400);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'operations.manage',
          body,
          idempotencyKey: `snapshot-put:${workspaceId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: `snapshot:${workspaceId}`,
            type: 'operations',
          },
          sourceRefs: [`workspace:${workspaceId}`, 'snapshot'],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        return jsonResponse(await store.putSnapshot(workspaceId, body));
      }
      if (snapshotMatch && request.method === 'PATCH') {
        const body = await readJsonBody<Parameters<WorkspaceStore['patchSnapshot']>[1]>(request);
        const workspaceId = snapshotMatch[1];

        if (!body) {
          return jsonResponse({ error: 'Snapshot patch body is required.' }, 400);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'operations.manage',
          body,
          idempotencyKey: `snapshot-patch:${workspaceId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: `snapshot:${workspaceId}`,
            type: 'operations',
          },
          sourceRefs: [`workspace:${workspaceId}`, 'snapshot'],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        return jsonResponse(await store.patchSnapshot(workspaceId, body));
      }

      const resourcesMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/backend-resources$/);
      if (resourcesMatch && request.method === 'GET') {
        const workspaceId = resourcesMatch[1];
        const authorizationResponse = await authorizeAuditReadEndpoint({
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resourceId: `backend-resources:${workspaceId}`,
          workspaceId,
        });

        if (authorizationResponse) {
          return authorizationResponse;
        }

        const snapshot = await store.getSnapshot(workspaceId);

        return jsonResponse(buildBackendResourceCatalog(snapshot));
      }

      const resourceMutationBatchMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/resource-mutations\/run-batch$/,
      );
      if (resourceMutationBatchMatch && request.method === 'POST') {
        const workspaceId = resourceMutationBatchMatch[1];
        const body = await readJsonBody<Record<string, unknown>>(request);

        if (!isRecord(body)) {
          return jsonResponse({ error: 'Resource mutation batch body is required.' }, 400);
        }

        const { id, idempotencyKey, operation, startedAt } = body;
        if (typeof id !== 'string' || !id) {
          return jsonResponse({ error: 'Resource mutation batch id is required.' }, 400);
        }
        if (typeof idempotencyKey !== 'string' || !idempotencyKey) {
          return jsonResponse({ error: 'Resource mutation batch idempotencyKey is required.' }, 400);
        }
        if (typeof operation !== 'string' || !operation) {
          return jsonResponse({ error: 'Resource mutation batch operation is required.' }, 400);
        }
        if (startedAt !== undefined && typeof startedAt !== 'string') {
          return jsonResponse({ error: 'Resource mutation batch startedAt must be a string.' }, 400);
        }

        const parsedSteps = parseResourceMutationBatchSteps(body.steps);
        if (parsedSteps.error || !parsedSteps.steps) {
          return jsonResponse({ error: parsedSteps.error }, 400);
        }
        const steps = parsedSteps.steps;
        const authorizationResult = await authorizeResourceMutationBatchRequest({
          body,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          steps,
          workspaceId,
        });
        const deniedAuthorization = authorizationResult?.deniedAuthorization;

        if (deniedAuthorization) {
          await persistEnterpriseAuthorizationAuditEvents({
            authorizations: authorizationResult?.authorizations ?? [],
            repository: resourceRepository,
            workspaceId,
          });
          return enterpriseForbiddenResponse(deniedAuthorization);
        }

        await persistEnterpriseAuthorizationAuditEvents({
          authorizations: authorizationResult?.authorizations ?? [],
          repository: resourceRepository,
          workspaceId,
        });
        const allowedBatchAuthorization = authorizationResult?.authorizations.find(
          (authorization) => authorization.decision.allowed,
        );
        const governanceDiscoveryActor = resolveCommandActor({
          authorization: allowedBatchAuthorization,
          body,
          fallback: 'resource-mutation-batch',
          options,
          request,
        });

        const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(
          resourceRepository,
          workspaceId,
          idempotencyKey,
        );
        if (existingReceipt) {
          const replayedReceipt = await recordResourceMutationReceiptReplay({
            batchId: id,
            now: now(),
            repository: resourceRepository,
            receipt: existingReceipt,
            workspaceId,
          });

          return jsonResponse({ receipt: replayedReceipt, idempotentReplay: true });
        }

        try {
          const receipt = await runBackendResourceMutationBatch(
            buildResourceMutationApi(resourceRepository, workspaceId),
            {
              id,
              idempotencyKey,
              operation,
              startedAt,
              steps,
            },
          );

          await persistResourceMutationReceipt(resourceRepository, workspaceId, receipt);
          await persistResourceMutationGovernanceDiscovery({
            actorId: governanceDiscoveryActor,
            actorName: options.enterpriseAccess
              ? undefined
              : typeof body.actorName === 'string'
                ? body.actorName
                : undefined,
            now: now(),
            receipt,
            repository: resourceRepository,
            workspaceId,
          });

          return jsonResponse({ receipt });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);
            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Resource mutation batch failed.' }, 400);
        }
      }

      const genericResourceMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/resources\/([^/]+)(?:\/([^/]+))?$/);
      if (genericResourceMatch && request.method === 'GET') {
        const [, workspaceId, tableName, rawResourceId] = genericResourceMatch;

        if (!isResourceTableName(tableName)) {
          return jsonResponse({ error: `Resource table ${tableName} is not defined.` }, 404);
        }

        const resourceId = rawResourceId ? decodeURIComponent(rawResourceId) : undefined;
        const requestNow = now();
        const resourceForRead = resourceId ? await resourceRepository.get(workspaceId, tableName, resourceId) : undefined;
        const rowReadTargets = resourceForRead
          ? await enterpriseResourceReadTargetsForRow(tableName, resourceForRead, resourceRepository, workspaceId)
          : undefined;
        const authorization = await authorizeResourceReadEndpointRequest({
          now: requestNow,
          options,
          repository: resourceRepository,
          request,
          resourceId,
          tableName,
          targetOverrides: rowReadTargets,
          workspaceId,
        });

        if (authorization && !authorization.decision.allowed) {
          if (!resourceId) {
            const rows = await resourceRepository.list(workspaceId, tableName);
            const filtered = await filterEnterpriseResourceListRows({
              authorization,
              now: requestNow,
              options,
              repository: resourceRepository,
              rows,
              tableName,
              workspaceId,
            });

            if (filtered) {
              await persistEnterpriseAuthorizationAuditEvent({
                authorization: filtered.authorization,
                repository: resourceRepository,
                workspaceId,
              });

              return jsonResponse(filtered.rows);
            }
          }

          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId,
          });
          return enterpriseForbiddenResponse(authorization);
        }

        await persistEnterpriseAuthorizationAuditEvent({
          authorization,
          repository: resourceRepository,
          workspaceId,
        });

        if (resourceId) {
          const resource = resourceForRead;

          return resource ? jsonResponse(resource) : jsonResponse({ error: `${resourceId} was not found.` }, 404);
        }

        const rows = await resourceRepository.list(workspaceId, tableName);

        return jsonResponse(rows);
      }
      if (genericResourceMatch && request.method === 'DELETE') {
        const [, workspaceId, tableName, rawResourceId] = genericResourceMatch;

        if (!isResourceTableName(tableName)) {
          return jsonResponse({ error: `Resource table ${tableName} is not defined.` }, 404);
        }

        if (!rawResourceId) {
          return jsonResponse({ error: 'Resource id is required.' }, 400);
        }

        const resourceId = decodeURIComponent(rawResourceId);
        const authorization = await authorizeResourceWriteEndpointRequest({
          body: undefined,
          method: request.method,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resourceId,
          tableName,
          workspaceId,
        });

        if (authorization && !authorization.decision.allowed) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId,
          });
          return enterpriseForbiddenResponse(authorization);
        }

        try {
          const resource = await deleteResourceRow(resourceRepository, workspaceId, tableName, resourceId);
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId,
          });

          return resource ? jsonResponse({ resource }) : jsonResponse({ error: `${resourceId} was not found.` }, 404);
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Resource delete failed.';

          return jsonResponse({ error: message }, message.includes('read-only') ? 409 : 400);
        }
      }
      if (genericResourceMatch && ['PATCH', 'POST', 'PUT'].includes(request.method)) {
        const [, workspaceId, tableName, rawResourceId] = genericResourceMatch;

        if (!isResourceTableName(tableName)) {
          return jsonResponse({ error: `Resource table ${tableName} is not defined.` }, 404);
        }

        const body = await readJsonBody<Record<string, unknown>>(request);
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return jsonResponse({ error: 'Resource body is required.' }, 400);
        }

        const resourceId = rawResourceId ? decodeURIComponent(rawResourceId) : getResourceLikeId(body);
        if (!resourceId) {
          return jsonResponse({ error: 'Resource id is required.' }, 400);
        }

        const authorization = await authorizeResourceWriteEndpointRequest({
          body,
          method: request.method,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resourceId,
          tableName,
          workspaceId,
        });

        if (authorization && !authorization.decision.allowed) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId,
          });
          return enterpriseForbiddenResponse(authorization);
        }

        const existing = await resourceRepository.get(workspaceId, tableName, resourceId);
        if (request.method === 'PATCH' && !existing) {
          return jsonResponse({ error: `${resourceId} was not found.` }, 404);
        }

        const row = request.method === 'PATCH' ? { ...(existing as object), ...body } : { ...body };
        const bodyResourceId = getResourceLikeId(row);
        if (bodyResourceId && bodyResourceId !== resourceId) {
          return jsonResponse({ error: `Resource id ${bodyResourceId} does not match path id ${resourceId}.` }, 409);
        }

        try {
          const resource = await upsertResourceRow(resourceRepository, workspaceId, tableName, {
            ...row,
            ...(rawResourceId && !bodyResourceId ? { id: resourceId } : {}),
          });
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId,
          });

          return jsonResponse({ resource });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Resource write failed.';

          return jsonResponse({ error: message }, message.includes('read-only') ? 409 : 400);
        }
      }

      const agentModelDryRunMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/agent-model-routes\/([^/]+)\/dry-run$/,
      );
      if (agentModelDryRunMatch && request.method === 'POST') {
        const workspaceId = agentModelDryRunMatch[1];
        const routeId = decodeURIComponent(agentModelDryRunMatch[2]);
        const body = (await readJsonBody<Partial<AgentModelDryRunRequest>>(request)) ?? {};
        const identity = readEnterpriseRequestIdentity(request, body);
        const authorization = await authorizeEnterpriseBackendAction({
          action: 'connector.config_validate',
          actor: identity.actor,
          actorType: identity.actorType,
          idempotencyKey: `agent-model:dry-run:${routeId}`,
          now: now(),
          options,
          repository: resourceRepository,
          resource: {
            id: `agent-model-route:${routeId}`,
            type: 'connector',
          },
          sourceRefs: [`agent-model-route:${routeId}`],
          workspaceId,
        });

        if (authorization && !authorization.decision.allowed) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId,
          });
          return enterpriseForbiddenResponse(authorization);
        }

        const [providers, routes, credentials] = await Promise.all([
          resourceRepository.list(workspaceId, 'agent_model_providers'),
          resourceRepository.list(workspaceId, 'agent_model_routes'),
          resourceRepository.list(workspaceId, 'service_credentials'),
        ]);
        const materializedCredentials = await materializeAgentModelCredentials({
          context: {
            actor: identity.actor,
            purpose: 'agent_model_dry_run',
            tenantId: options.enterpriseAccess?.tenantId,
            workspaceId,
          },
          credentials,
          resolver: options.secretResolver,
        });

        const result = await dryRunAgentModelRoute({
          credentials: materializedCredentials.credentials,
          now: now(),
          providers,
          request: {
            ...body,
            actor: body.actor ?? identity.actor,
            workload: routeId as AgentModelDryRunRequest['workload'],
          },
          routes,
        });
        await persistEnterpriseAuthorizationAuditEvent({
          authorization,
          repository: resourceRepository,
          workspaceId,
        });

        return jsonResponse(result);
      }

      const channelListMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/channels$/);
      if (channelListMatch && request.method === 'GET') {
        const workspaceId = channelListMatch[1];
        const requestNow = now();
        const authorization = await authorizeResourceReadEndpointRequest({
          now: requestNow,
          options,
          repository: resourceRepository,
          request,
          tableName: 'channels',
          workspaceId,
        });

        if (authorization && !authorization.decision.allowed) {
          const rows = await resourceRepository.list(workspaceId, 'channels');
          const filtered = await filterEnterpriseResourceListRows({
            authorization,
            now: requestNow,
            options,
            repository: resourceRepository,
            rows,
            tableName: 'channels',
            workspaceId,
          });

          if (filtered) {
            await persistEnterpriseAuthorizationAuditEvent({
              authorization: filtered.authorization,
              repository: resourceRepository,
              workspaceId,
            });

            return jsonResponse(filtered.rows);
          }

          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId,
          });
          return enterpriseForbiddenResponse(authorization);
        }

        await persistEnterpriseAuthorizationAuditEvent({
          authorization,
          repository: resourceRepository,
          workspaceId,
        });

        return jsonResponse(await resourceRepository.list(workspaceId, 'channels'));
      }

      const channelDetailMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)$/);
      if (channelDetailMatch && request.method === 'GET') {
        const workspaceId = channelDetailMatch[1];
        const channelId = channelDetailMatch[2];
        const requestNow = now();
        const channel = await resourceRepository.get(workspaceId, 'channels', channelId);
        const rowReadTargets = channel
          ? await enterpriseResourceReadTargetsForRow('channels', channel, resourceRepository, workspaceId)
          : undefined;
        const authorization = await authorizeResourceReadEndpointRequest({
          now: requestNow,
          options,
          repository: resourceRepository,
          request,
          resourceId: channelId,
          tableName: 'channels',
          targetOverrides: rowReadTargets,
          workspaceId,
        });

        if (authorization && !authorization.decision.allowed) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId,
          });
          return enterpriseForbiddenResponse(authorization);
        }

        await persistEnterpriseAuthorizationAuditEvent({
          authorization,
          repository: resourceRepository,
          workspaceId,
        });

        return channel ? jsonResponse(channel) : jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
      }

      const channelReadReceiptEventsMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/read-receipts\/events$/,
      );
      if (channelReadReceiptEventsMatch && request.method === 'GET') {
        const [workspaceId, channelId] = [channelReadReceiptEventsMatch[1], channelReadReceiptEventsMatch[2]];
        const since = url.searchParams.get('since')?.trim() || undefined;
        const limitValue = url.searchParams.get('limit')?.trim();
        const limit = limitValue === undefined || limitValue === '' ? undefined : Number(limitValue);

        if (since && Number.isNaN(Date.parse(since))) {
          return jsonResponse({ error: 'since must be an ISO timestamp.' }, 400);
        }

        if (limit !== undefined && (!Number.isInteger(limit) || limit < 1)) {
          return jsonResponse({ error: 'limit must be a positive integer.' }, 400);
        }

        const snapshot = await loadChannelCollaborationMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        const eventLimit = limit === undefined ? undefined : Math.min(limit, 200);
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.read',
          body: {
            limit: eventLimit,
            since,
          },
          idempotencyKey:
            request.headers.get('idempotency-key') ??
            `channel-thread-read-receipts:${channelId}:${since ?? 'latest'}:${eventLimit ?? 'default'}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        return jsonResponse({
          events: buildChannelThreadReadReceiptEvents({
            auditEvents: snapshot.auditEvents,
            channelId,
            limit: eventLimit,
            since,
            threads: snapshot.channelThreads,
          }),
        });
      }

      const dailyCognitiveDiffCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/daily-diffs$/,
      );
      if (dailyCognitiveDiffCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
        }>(request);

        if (!body?.actorId) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        const [workspaceId, channelId] = [dailyCognitiveDiffCreateMatch[1], dailyCognitiveDiffCreateMatch[2]];
        const snapshot = await loadDailyCognitiveDiffSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey: `daily-diff:${channelId}:${body.actorId}:${now()}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-member:${body.actorId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const result = createDailyCognitiveDiff({
            actor,
            channel,
            channelMessages: snapshot.channelMessages,
            cognitiveDiffs: snapshot.cognitiveDiffs,
            externalInformationScanRuns: snapshot.externalInformationScanRuns,
            now: now(),
          });
          const receipt = await persistDailyCognitiveDiffResources({
            auditEvent: result.auditEvent,
            diff: result.diff,
            repository: resourceRepository,
            workspaceId,
          });

          return jsonResponse({
            auditEvent: result.auditEvent,
            diff: result.diff,
            receipt,
            snapshot: {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
              cognitiveDiffs: [
                result.diff,
                ...snapshot.cognitiveDiffs.filter((diff) => diff.id !== result.diff.id),
              ],
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Daily cognitive diff failed.' }, 400);
        }
      }

      const channelMessageCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/messages$/,
      );
      if (channelMessageCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          content?: string;
          attachments?: ChannelMessageAttachmentInput[];
          kind?: ChannelMessage['kind'];
          replyToMessageId?: string;
          sharedPost?: ChannelMessage['sharedPost'];
          sourceRefs?: string[];
        }>(request);

        if (!body?.actorId || !body.content) {
          return jsonResponse({ error: 'actorId and content are required.' }, 400);
        }

        const [workspaceId, channelId] = [channelMessageCreateMatch[1], channelMessageCreateMatch[2]];
        const sourceRefs = toSignalHubStringArray(body.sourceRefs);
        const snapshot = await loadChannelParticipantMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey: `channel-message:${channelId}:${body.actorId}:${body.kind ?? 'text'}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [
            `channel:${channelId}`,
            `channel-member:${body.actorId}`,
            ...(body.replyToMessageId ? [`channel-message:${body.replyToMessageId}`] : []),
            ...sourceRefs,
          ],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const replyToMessage = body.replyToMessageId
            ? snapshot.channelMessages.find(
                (message) => message.id === body.replyToMessageId && message.channelId === channelId,
              )
            : undefined;

          if (body.replyToMessageId && !replyToMessage) {
            return jsonResponse({ error: `Reply target ${body.replyToMessageId} was not found in channel ${channelId}.` }, 404);
          }

          const result = createBackendChannelMessage({
            actor,
            attachments: body.attachments,
            channel,
            content: body.content,
            kind: body.kind,
            now: now(),
            replyToMessage,
            sharedPost: body.sharedPost,
            sourceRefs,
          });
          const receipt = await persistChannelMessageResources({
            auditEvent: result.auditEvent,
            message: result.message,
            repository: resourceRepository,
            workspaceId,
          });
          // Phase 1 实时投递：消息落库后扇出，订阅同一 workspace 的其他客户端即时收到。
          options.realtimePublish?.({
            type: 'channel-message',
            workspaceId,
            channelId,
            payload: result.message,
            emittedAt: now(),
          });
          const parsedAgentTrigger = parseSignalHubAgentMessageTrigger(channelId, result.message.content);
          const agentHubTriggerAgentId = resolveSignalHubAgentTriggerAgentId(snapshot, channelId);
          const agentFollowUpTrigger = parsedAgentTrigger
            ? undefined
            : buildSignalHubAgentFollowUpTrigger({
                channelId,
                message: result.message,
                replyToMessage,
                workspaceId,
              });
          const agentHubTriggerRequest = parsedAgentTrigger
            ? {
                agentId: agentHubTriggerAgentId,
                attachments: (result.message.attachments ?? []).map((attachment) => ({
                  name: attachment.name,
                  ...(attachment.url ? { url: attachment.url } : {}),
                })),
                certaintyLevel: 'medium' as const,
                channelId,
                excludeHistoryMessageIds: [result.message.id],
                message: parsedAgentTrigger.message,
                requesterId: actor.id,
                scopeContext: {
                  channelId,
                  rootMessageId: result.message.id,
                  source: parsedAgentTrigger.source,
                  workspaceId,
                },
                sourceEvent: {
                  sourceId: result.message.id,
                  sourceSystem: 'signalhub' as const,
                  summary: parsedAgentTrigger.message,
                  type: 'conversation_insight' as const,
                },
                sourceRefs: uniqueStrings([
                  `channel:${channelId}`,
                  `channel-member:${actor.id}`,
                  `channel-message:${result.message.id}`,
                ]),
                workspaceId,
              }
            : agentFollowUpTrigger
              ? {
                  agentId: agentHubTriggerAgentId,
                  attachments: (result.message.attachments ?? []).map((attachment) => ({
                    name: attachment.name,
                    ...(attachment.url ? { url: attachment.url } : {}),
                  })),
                  certaintyLevel: 'medium' as const,
                  channelId,
                  excludeHistoryMessageIds: [result.message.id],
                  injectedContext: agentFollowUpTrigger.injectedContext,
                  message: agentFollowUpTrigger.message,
                  requesterId: actor.id,
                  scopeContext: {
                    channelId,
                    parentMessageId: agentFollowUpTrigger.parentMessageId,
                    previousExecutionId: agentFollowUpTrigger.previousExecutionId,
                    rootMessageId: agentFollowUpTrigger.rootMessageId,
                    source: agentFollowUpTrigger.source,
                    workspaceId,
                  },
                  sourceEvent: {
                    sourceId: result.message.id,
                    sourceSystem: 'signalhub' as const,
                    summary: agentFollowUpTrigger.message,
                    type: 'conversation_insight' as const,
                  },
                  sourceRefs: uniqueStrings([
                    `channel:${channelId}`,
                    `channel-member:${actor.id}`,
                    `channel-message:${result.message.id}`,
                    `channel-message:${agentFollowUpTrigger.parentMessageId}`,
                    `${agentHubExecutionSourceRefPrefix}${agentFollowUpTrigger.previousExecutionId}`,
                  ]),
                  workspaceId,
                }
              : undefined;
          const agentHubTrigger = agentHubTriggerRequest
            ? await dispatchExternalExecutionTrigger({
                fallbackActor: actor.id,
                trigger: agentHubTriggerRequest,
              })
            : undefined;
          const snapshotAfterMessage = await store.getSnapshot(workspaceId);
          const messageEventSnapshot = {
            ...snapshotAfterMessage,
            channelMembers: snapshot.channelMembers,
            channelMessages: [
              result.message,
              ...snapshotAfterMessage.channelMessages.filter((message) => message.id !== result.message.id),
            ],
            channels: snapshot.channels,
          };
          const hasMessagePostedWorkflow = messageEventSnapshot.channelWorkflowDrafts.some(
            (draft) =>
              isChannelWorkflowDraftRunnable(draft) &&
              channelWorkflowDraftCanObserveChannel(draft, channelId) &&
              draft.trigger === '消息发布',
          );
          const workflowEvent = hasMessagePostedWorkflow
            ? await runChannelWorkflowEventTriggers({
                actorId: actor.id,
                actorName: actor.name,
                channelId,
                eventId: `message:${result.message.id}:created`,
                eventSourceRefs: [`channel:${channelId}`, `channel-message:${result.message.id}`],
                inputVariables: {
                  'event.channel_id': channelId,
                  'event.message_author_id': actor.id,
                  'event.message_author_name': actor.name,
                  'event.message_id': result.message.id,
                  'event.message_kind': result.message.kind,
                  'event.message_text': result.message.content,
                },
                now,
                snapshot: messageEventSnapshot,
                store,
                trigger: '消息发布',
                workspaceId,
              })
            : undefined;
          const responseSnapshot =
            workflowEvent?.snapshot ?? {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
              channelMessages: [
                result.message,
                ...snapshot.channelMessages.filter((message) => message.id !== result.message.id),
              ],
            };

          return jsonResponse({
            auditEvent: result.auditEvent,
            message: result.message,
            receipt,
            snapshot: responseSnapshot,
            ...(agentHubTrigger ? { agentHubTrigger } : {}),
            ...(workflowEvent ? { workflowEvent } : {}),
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel message failed.' }, 400);
        }
      }

      const channelMessageAgentHubExecutionCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/messages\/([^/]+)\/agenthub-executions$/,
      );
      if (channelMessageAgentHubExecutionCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          prompt?: string;
        }>(request);

        if (!body?.actorId) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        const [workspaceId, channelId, messageId] = [
          channelMessageAgentHubExecutionCreateMatch[1],
          channelMessageAgentHubExecutionCreateMatch[2],
          channelMessageAgentHubExecutionCreateMatch[3],
        ];
        const snapshot = await loadChannelParticipantMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const selectedMessage = snapshot.channelMessages.find(
          (message) => message.id === messageId && message.channelId === channelId,
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        if (!selectedMessage) {
          return jsonResponse({ error: `Channel message ${messageId} was not found in channel ${channelId}.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey: `agenthub-message-shortcut:${channelId}:${messageId}:${body.actorId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-member:${body.actorId}`, `channel-message:${messageId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const agentHubTriggerAgentId = resolveSignalHubAgentTriggerAgentId(snapshot, channelId);
        const agentHubTriggerRequest = buildSignalHubAgentMessageShortcutTrigger({
          actorId: actor.id,
          agentId: agentHubTriggerAgentId,
          channelId,
          prompt: body.prompt,
          selectedMessage,
          workspaceId,
        });

        if (!agentHubTriggerRequest) {
          return jsonResponse({ error: `AgentHub message shortcuts are not configured for channel ${channelId}.` }, 400);
        }

        const agentHubTrigger = await dispatchExternalExecutionTrigger({
          fallbackActor: actor.id,
          trigger: agentHubTriggerRequest,
        });

        return jsonResponse({
          agentHubTrigger,
          message: selectedMessage,
        });
      }

      const channelMessageUpdateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/messages\/([^/]+)$/,
      );
      if (channelMessageUpdateMatch && request.method === 'PATCH') {
        const body = await readJsonBody<{
          actorId?: string;
          content?: string;
        }>(request);

        if (!body?.actorId || !body.content?.trim()) {
          return jsonResponse({ error: 'actorId and content are required.' }, 400);
        }

        const [workspaceId, channelId, messageId] = [
          channelMessageUpdateMatch[1],
          channelMessageUpdateMatch[2],
          channelMessageUpdateMatch[3],
        ];
        const snapshot = await loadChannelParticipantMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const message = snapshot.channelMessages.find(
          (candidate) => candidate.id === messageId && candidate.channelId === channelId,
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        if (!message) {
          return jsonResponse({ error: `Channel message ${messageId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey: request.headers.get('idempotency-key') ?? `channel-message-edit:${messageId}:${body.actorId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-message:${messageId}`, `channel-member:${body.actorId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const eventTime = now();
          const editedMessage = editChannelMessage({
            actorId: actor.id,
            content: body.content,
            message,
            now: eventTime,
          });
          const auditEvent = withAuditSourceRefs(
            {
              id: `audit-channel-message-edited-${message.id}-${compactResourceBatchId(eventTime)}`,
              action: 'channel.message_edited',
              actor: actor.name,
              targetId: message.id,
              targetType: 'ChannelMessage',
              summary: `${actor.name} 编辑了 ${channel.name} 的频道消息：${editedMessage.content.slice(0, 48)}`,
              createdAt: eventTime,
            },
            [`channel:${channelId}`, `channel-message:${message.id}`, `channel-member:${actor.id}`],
          );
          const receipt = await persistChannelMessageEditResources({
            auditEvent,
            message: editedMessage,
            repository: resourceRepository,
            workspaceId,
          });
          // Phase 1 实时投递：编辑后扇出更新事件。
          options.realtimePublish?.({
            type: 'channel-message-updated',
            workspaceId,
            channelId,
            payload: editedMessage,
            emittedAt: eventTime,
          });

          return jsonResponse({
            auditEvent,
            message: editedMessage,
            receipt,
            snapshot: {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
              channelMessages: [
                editedMessage,
                ...snapshot.channelMessages.filter((candidate) => candidate.id !== editedMessage.id),
              ],
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel message edit failed.' }, 400);
        }
      }

      if (channelMessageUpdateMatch && request.method === 'DELETE') {
        const body = await readJsonBody<{
          actorId?: string;
        }>(request);

        if (!body?.actorId) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        const [workspaceId, channelId, messageId] = [
          channelMessageUpdateMatch[1],
          channelMessageUpdateMatch[2],
          channelMessageUpdateMatch[3],
        ];
        const snapshot = await loadChannelParticipantMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const message = snapshot.channelMessages.find(
          (candidate) => candidate.id === messageId && candidate.channelId === channelId,
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        if (!message) {
          return jsonResponse({ error: `Channel message ${messageId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey:
            request.headers.get('idempotency-key') ?? `channel-message-delete:${messageId}:${body.actorId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-message:${messageId}`, `channel-member:${body.actorId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const deletedMessage = deleteChannelMessage({
            actorId: actor.id,
            message,
          });
          const eventTime = now();
          const auditEvent = withAuditSourceRefs(
            {
              id: `audit-channel-message-deleted-${message.id}-${compactResourceBatchId(eventTime)}`,
              action: 'channel.message_deleted',
              actor: actor.name,
              targetId: message.id,
              targetType: 'ChannelMessage',
              summary: `${actor.name} 删除了 ${channel.name} 的频道消息：${message.content.slice(0, 48)}`,
              createdAt: eventTime,
            },
            [`channel:${channelId}`, `channel-message:${message.id}`, `channel-member:${actor.id}`],
          );
          const receipt = await persistChannelMessageDeleteResources({
            auditEvent,
            message: deletedMessage,
            repository: resourceRepository,
            workspaceId,
          });
          // Phase 1 实时投递：删除后扇出删除事件（载荷只需 id + channelId）。
          options.realtimePublish?.({
            type: 'channel-message-deleted',
            workspaceId,
            channelId,
            payload: { id: deletedMessage.id, channelId },
            emittedAt: eventTime,
          });

          return jsonResponse({
            auditEvent,
            deletedMessageId: deletedMessage.id,
            receipt,
            snapshot: {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
              channelMessages: snapshot.channelMessages.filter((candidate) => candidate.id !== deletedMessage.id),
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel message deletion failed.' }, 400);
        }
      }

      const channelMessageReactionToggleMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/messages\/([^/]+)\/reactions$/,
      );
      if (channelMessageReactionToggleMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          label?: string;
          reactionKey?: string;
        }>(request);

        if (!body?.actorId || !body.reactionKey?.trim()) {
          return jsonResponse({ error: 'actorId and reactionKey are required.' }, 400);
        }

        const [workspaceId, channelId, messageId] = [
          channelMessageReactionToggleMatch[1],
          channelMessageReactionToggleMatch[2],
          channelMessageReactionToggleMatch[3],
        ];
        const snapshot = await loadChannelParticipantMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const message = snapshot.channelMessages.find(
          (candidate) => candidate.id === messageId && candidate.channelId === channelId,
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        if (!message) {
          return jsonResponse({ error: `Channel message ${messageId} was not found.` }, 404);
        }

        const reactionKey = body.reactionKey.trim();
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey: request.headers.get('idempotency-key') ?? `channel-message-reaction:${messageId}:${body.actorId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-message:${messageId}`, `channel-member:${body.actorId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const toggled = toggleChannelMessageReaction({
            actorId: actor.id,
            label: body.label,
            message,
            reactionKey,
          });
          const reactionLabel = resolveChannelMessageReactionLabel(reactionKey, body.label);
          const action =
            toggled.status === 'added' ? 'channel.message_reaction_added' : 'channel.message_reaction_removed';
          const eventTime = now();
          const auditEvent = withAuditSourceRefs(
            {
              id: `audit-channel-message-reaction-${message.id}-${toggled.status}-${compactResourceBatchId(
                `${reactionKey}-${actor.id}-${eventTime}`,
              )}`,
              action,
              actor: actor.name,
              targetId: message.id,
              targetType: 'ChannelMessage',
              summary:
                toggled.status === 'added'
                  ? `${actor.name} 在 ${channel.name} 对消息添加了「${reactionLabel}」反应`
                  : `${actor.name} 在 ${channel.name} 移除了消息的「${reactionLabel}」反应`,
              createdAt: eventTime,
            },
            [`channel:${channelId}`, `channel-message:${message.id}`, `channel-member:${actor.id}`],
          );
          const receipt = await persistChannelMessageReactionResources({
            auditEvent,
            message: toggled.message,
            repository: resourceRepository,
            workspaceId,
          });
          // Phase 1 实时投递：反应变化后扇出带最新 reactionSummary 的消息。
          options.realtimePublish?.({
            type: 'channel-message-reaction',
            workspaceId,
            channelId,
            payload: toggled.message,
            emittedAt: eventTime,
          });
          const snapshotAfterReaction = await store.getSnapshot(workspaceId);
          const reactionEventSnapshot = {
            ...snapshotAfterReaction,
            channelMembers: snapshot.channelMembers,
            channelMessages: [
              toggled.message,
              ...snapshotAfterReaction.channelMessages.filter((candidate) => candidate.id !== toggled.message.id),
            ],
            channels: snapshot.channels,
          };
          const hasReactionWorkflow =
            toggled.status === 'added' &&
            reactionEventSnapshot.channelWorkflowDrafts.some(
              (draft) =>
                isChannelWorkflowDraftRunnable(draft) &&
                channelWorkflowDraftCanObserveChannel(draft, channelId) &&
                draft.trigger === '当有人使用表情回应',
            );
          const workflowEvent = hasReactionWorkflow
            ? await runChannelWorkflowEventTriggers({
                actorId: actor.id,
                actorName: actor.name,
                channelId,
                eventId: `reaction:${message.id}:${reactionKey}:${actor.id}:added`,
                eventSourceRefs: [
                  `channel:${channelId}`,
                  `channel-message:${message.id}`,
                  `channel-reaction:${reactionKey}`,
                ],
                inputVariables: {
                  'event.channel_id': channelId,
                  'event.message_id': message.id,
                  'event.message_text': message.content,
                  'event.reaction_key': reactionKey,
                  'event.reaction_label': reactionLabel,
                  'event.reactor_id': actor.id,
                  'event.reactor_name': actor.name,
                },
                now,
                snapshot: reactionEventSnapshot,
                store,
                trigger: '当有人使用表情回应',
                workspaceId,
              })
            : undefined;
          const responseSnapshot =
            workflowEvent?.snapshot ?? {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
              channelMessages: [
                toggled.message,
                ...snapshot.channelMessages.filter((candidate) => candidate.id !== toggled.message.id),
              ],
            };

          return jsonResponse({
            auditEvent,
            message: toggled.message,
            receipt,
            snapshot: responseSnapshot,
            ...(workflowEvent ? { workflowEvent } : {}),
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel reaction failed.' }, 400);
        }
      }

      const channelMessageUserFlagToggleMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/messages\/([^/]+)\/user-flags$/,
      );
      if (channelMessageUserFlagToggleMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          flag?: unknown;
        }>(request);

        if (!body?.actorId || !isChannelMessageUserFlag(body.flag)) {
          return jsonResponse({ error: 'actorId and a valid flag are required.' }, 400);
        }

        const [workspaceId, channelId, messageId] = [
          channelMessageUserFlagToggleMatch[1],
          channelMessageUserFlagToggleMatch[2],
          channelMessageUserFlagToggleMatch[3],
        ];
        const snapshot = await loadChannelParticipantMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const message = snapshot.channelMessages.find(
          (candidate) => candidate.id === messageId && candidate.channelId === channelId,
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        if (!message) {
          return jsonResponse({ error: `Channel message ${messageId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey:
            request.headers.get('idempotency-key') ?? `channel-message-user-flag:${messageId}:${body.flag}:${body.actorId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-message:${messageId}`, `channel-member:${body.actorId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const toggled = toggleChannelMessageUserFlag({
            actorId: actor.id,
            flag: body.flag,
            message,
          });
          const eventTime = now();
          const action =
            body.flag === 'saved'
              ? toggled.status === 'added'
                ? 'channel.message_saved'
                : 'channel.message_unsaved'
              : toggled.status === 'added'
                ? 'channel.message_later_marked'
                : 'channel.message_later_cleared';
          const flagLabel = body.flag === 'saved' ? '收藏' : '稍后处理';
          const auditEvent = withAuditSourceRefs(
            {
              id: `audit-channel-message-user-flag-${message.id}-${body.flag}-${toggled.status}-${compactResourceBatchId(
                `${actor.id}-${eventTime}`,
              )}`,
              action,
              actor: actor.name,
              targetId: message.id,
              targetType: 'ChannelMessage',
              summary:
                toggled.status === 'added'
                  ? `${actor.name} 在 ${channel.name} 将消息标记为「${flagLabel}」`
                  : `${actor.name} 在 ${channel.name} 取消了消息的「${flagLabel}」标记`,
              createdAt: eventTime,
            },
            [`channel:${channelId}`, `channel-message:${message.id}`, `channel-member:${actor.id}`],
          );
          const receipt = await persistChannelMessageUserFlagResources({
            auditEvent,
            message: toggled.message,
            repository: resourceRepository,
            workspaceId,
          });

          return jsonResponse({
            auditEvent,
            message: toggled.message,
            receipt,
            snapshot: {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
              channelMessages: [
                toggled.message,
                ...snapshot.channelMessages.filter((candidate) => candidate.id !== toggled.message.id),
              ],
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel message user flag failed.' }, 400);
        }
      }

      const channelWorkflowCommandMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/commands$/,
      );
      if (channelWorkflowCommandMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          commandId?: unknown;
          ideaId?: string;
          idempotencyKey?: string;
          payload?: string;
          replyToMessageId?: string;
          sharedPost?: ChannelMessage['sharedPost'];
        }>(request);

        if (!body?.actorId || !isChannelWorkflowCommandId(body.commandId) || !body.payload?.trim()) {
          return jsonResponse({ error: 'actorId, commandId and payload are required.' }, 400);
        }

        const [workspaceId, channelId] = [channelWorkflowCommandMatch[1], channelWorkflowCommandMatch[2]];
        const snapshot = await loadChannelWorkflowCommandSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const replyToMessage = body.replyToMessageId
          ? snapshot.channelMessages.find(
              (message) => message.id === body.replyToMessageId && message.channelId === channelId,
            )
          : undefined;

        if (body.replyToMessageId && !replyToMessage) {
          return jsonResponse({ error: `Reply target ${body.replyToMessageId} was not found in channel ${channelId}.` }, 404);
        }

        const commandIdempotencyKey = resolveChannelWorkflowCommandIdempotencyKey({
          body: {
            actorId: body.actorId,
            commandId: body.commandId,
            ideaId: body.ideaId,
            idempotencyKey: body.idempotencyKey,
            payload: body.payload.trim(),
            replyToMessageId: body.replyToMessageId,
            sharedPost: body.sharedPost,
          },
          channelId,
          request,
          workspaceId,
        });
        const commandAuthorizationAction: EnterprisePermissionAction =
          body.commandId === 'idea' ? 'idea.promote' : body.commandId === 'research' ? 'idea.write' : 'channel.write';
        const authorization = await authorizeEnterpriseRequestAction({
          action: commandAuthorizationAction,
          body,
          idempotencyKey: commandIdempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [
            `channel:${channelId}`,
            `channel-member:${body.actorId}`,
            ...(body.replyToMessageId ? [`channel-message:${body.replyToMessageId}`] : []),
            ...(body.ideaId ? [`idea:${body.ideaId}`] : []),
          ],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const existingCommandReceipt = await findResourceMutationReceiptByIdempotencyKey(
          resourceRepository,
          workspaceId,
          commandIdempotencyKey,
        );
        if (existingCommandReceipt) {
          const replayNow = now();
          const replayedReceipt = await recordResourceMutationReceiptReplay({
            batchId: `resource-batch-channel-workflow-${body.commandId}-command-replay-${compactResourceBatchId(replayNow)}`,
            now: replayNow,
            repository: resourceRepository,
            receipt: existingCommandReceipt,
            workspaceId,
          });
          const replayMessage = findChannelWorkflowCommandReplayMessage(snapshot, replayedReceipt);

          if (!replayMessage) {
            return jsonResponse(
              { error: `Channel workflow command replay message was not found for ${commandIdempotencyKey}.` },
              409,
            );
          }

          return jsonResponse({
            snapshot,
            auditEvents: [],
            effects: [],
            idempotentReplay: true,
            message: replayMessage,
            outboxItems: [],
            receipts: [replayedReceipt],
          });
        }

        const commandNow = now();
        const messageResult = createBackendChannelMessage({
          actor,
          channel,
          content: body.payload,
          now: commandNow,
          replyToMessage,
          sharedPost: body.sharedPost,
        });
        const snapshotWithMessage = {
          ...snapshot,
          auditEvents: pushAuditEvent(snapshot.auditEvents, messageResult.auditEvent),
          channelMessages: [
            messageResult.message,
            ...snapshot.channelMessages.filter((message) => message.id !== messageResult.message.id),
          ],
        };
        const commandAuditSourceRefs = buildChannelWorkflowCommandAuditSourceRefs(
          body.commandId,
          messageResult.message,
          [
            ...(body.ideaId ? [`idea:${body.ideaId}`] : []),
            ...(body.replyToMessageId ? [`channel-message:${body.replyToMessageId}`] : []),
          ],
        );

        if (body.commandId === 'signal') {
          const signal = createManualSignalFromChannelMessage({
            actor: actor.name,
            channels: snapshot.channels,
            message: messageResult.message,
            now: commandNow,
            topics: snapshot.topics,
          });
          const signalAuditEvent = withAuditSourceRefs(
            {
              id: `audit-signal-manual-marked-${signal.id}-${commandNow.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
              action: 'signal.manual_marked',
              actor: actor.name,
              targetId: signal.id,
              targetType: 'Signal',
              summary: `${actor.name} 将频道消息标记为机会信号：${signal.title}`,
              createdAt: commandNow,
            },
            commandAuditSourceRefs,
          );

          try {
            const receipt = await persistChannelWorkflowArtifactCommandResources({
              auditEvents: [signalAuditEvent],
              commandId: body.commandId,
              idempotencyKey: commandIdempotencyKey,
              messageAuditEvent: messageResult.auditEvent,
              message: messageResult.message,
              repository: resourceRepository,
              signals: [signal],
              workspaceId,
            });
            const updatedSnapshot = {
              ...snapshotWithMessage,
              auditEvents: pushAuditEvent(snapshotWithMessage.auditEvents, signalAuditEvent),
              signals: [signal, ...snapshot.signals.filter((item) => item.id !== signal.id)],
            };

            return jsonResponse({
              snapshot: updatedSnapshot,
              auditEvents: [messageResult.auditEvent, signalAuditEvent],
              effects: [],
              message: messageResult.message,
              outboxItems: [],
              receipts: [receipt],
            });
          } catch (error) {
            if (error instanceof BackendResourceMutationBatchError) {
              await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

              return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
            }

            return jsonResponse({ error: error instanceof Error ? error.message : 'Channel signal command failed.' }, 400);
          }
        }

        if (body.commandId === 'decision') {
          const sourceRefs = [`message:${messageResult.message.id}`];
          const title = messageResult.message.content.slice(0, 48);
          const discussion: ChannelDiscussion = {
            ...buildChannelDiscussion({
              actorId: actor.id,
              channelId,
              now: commandNow,
              participantIds: [messageResult.message.authorId],
              sourceRefs,
              title,
              topic: title,
            }),
            outcome: 'decision_record',
            status: 'decision_pending',
          };
          const canvas =
            snapshot.channelCanvases.find((candidate) => candidate.purpose === 'idea_validation' && candidate.status === 'active') ??
            snapshot.channelCanvases.find((candidate) => candidate.status === 'active') ??
            snapshot.channelCanvases[0];
          const blockResult = canvas
            ? createChannelCanvasBlockFromDiscussion({
                actorId: actor.id,
                actorName: actor.name,
                canvas,
                discussion,
                existingBlocks: snapshot.channelCanvasBlocks,
                now: commandNow,
              })
            : undefined;
          const blocks = blockResult ? [blockResult.block] : [];
          const auditEvents =
            blockResult?.created && blockResult.auditEvent
              ? [withAuditSourceRefs(blockResult.auditEvent, commandAuditSourceRefs)]
              : [];

          try {
            const receipt = await persistChannelWorkflowArtifactCommandResources({
              auditEvents,
              blocks,
              commandId: body.commandId,
              discussions: [discussion],
              idempotencyKey: commandIdempotencyKey,
              messageAuditEvent: messageResult.auditEvent,
              message: messageResult.message,
              repository: resourceRepository,
              workspaceId,
            });
            const updatedSnapshot = {
              ...snapshotWithMessage,
              auditEvents: auditEvents.reduce(
                (events, auditEvent) => pushAuditEvent(events, auditEvent),
                snapshotWithMessage.auditEvents,
              ),
              channelCanvasBlocks: [
                ...blocks,
                ...snapshot.channelCanvasBlocks.filter((block) => !blocks.some((item) => item.id === block.id)),
              ],
              channelDiscussions: [
                discussion,
                ...snapshot.channelDiscussions.filter((item) => item.id !== discussion.id),
              ],
            };

            return jsonResponse({
              snapshot: updatedSnapshot,
              auditEvents: [messageResult.auditEvent, ...auditEvents],
              effects: [],
              message: messageResult.message,
              outboxItems: [],
              receipts: [receipt],
            });
          } catch (error) {
            if (error instanceof BackendResourceMutationBatchError) {
              await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

              return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
            }

            return jsonResponse({ error: error instanceof Error ? error.message : 'Channel decision command failed.' }, 400);
          }
        }

        if (body.commandId === 'experiment') {
          const list =
            snapshot.channelLists.find((candidate) => candidate.kind === 'experiment_tracker' && candidate.status === 'active') ??
            snapshot.channelLists.find((candidate) => candidate.status === 'active') ??
            snapshot.channelLists[0];

          if (!list) {
            return jsonResponse({ error: `No active List was found in channel ${channelId}.` }, 404);
          }

          const linkedSignalIds = snapshot.signals
            .filter((signal) => signal.sourceRef.type === 'channel_message' && signal.sourceRef.id === messageResult.message.id)
            .map((signal) => signal.id);
          const linkedIdeaIds = Array.from(
            new Set(list.sourceRefs.filter((ref) => ref.startsWith('idea:')).map((ref) => ref.slice('idea:'.length))),
          );
          const result = createChannelListItemFromMessage({
            actorId: actor.id,
            actorName: actor.name,
            existingItems: snapshot.channelListItems,
            linkedIdeaIds,
            linkedSignalIds,
            list,
            message: messageResult.message,
            now: commandNow,
          });
          const auditEvents =
            result.created && result.auditEvent
              ? [withAuditSourceRefs(result.auditEvent, commandAuditSourceRefs)]
              : [];

          try {
            const receipt = await persistChannelWorkflowArtifactCommandResources({
              auditEvents,
              commandId: body.commandId,
              idempotencyKey: commandIdempotencyKey,
              items: [result.item],
              messageAuditEvent: messageResult.auditEvent,
              message: messageResult.message,
              repository: resourceRepository,
              workspaceId,
            });
            const updatedSnapshot = {
              ...snapshotWithMessage,
              auditEvents: auditEvents.reduce(
                (events, auditEvent) => pushAuditEvent(events, auditEvent),
                snapshotWithMessage.auditEvents,
              ),
              channelListItems: [
                result.item,
                ...snapshot.channelListItems.filter((item) => item.id !== result.item.id),
              ],
            };

            return jsonResponse({
              snapshot: updatedSnapshot,
              auditEvents: [messageResult.auditEvent, ...auditEvents],
              effects: [],
              message: messageResult.message,
              outboxItems: [],
              receipts: [receipt],
            });
          } catch (error) {
            if (error instanceof BackendResourceMutationBatchError) {
              await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

              return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
            }

            return jsonResponse({ error: error instanceof Error ? error.message : 'Channel experiment command failed.' }, 400);
          }
        }

        if (body.commandId === 'idea') {
          const governanceDecision = evaluateGovernanceEnforcement({
            operation: 'channel_idea_candidate_review',
            actor: actor.name,
            channelId,
            channelMembers: snapshot.channelMembers,
          });

          if (!governanceDecision.allowed) {
            return governanceForbiddenResponse(governanceDecision);
          }

          const candidate = buildChannelCommandIdeaCandidate({
            channel,
            message: messageResult.message,
            now: commandNow,
          });
          const result = applyChannelIdeaCandidateReview({
            actor: actor.name,
            candidate,
            channelIdeaCandidateStatuses: snapshot.channelIdeaCandidateStatuses,
            decision: 'accept',
            ideaRows: snapshot.ideas,
            knowledgeCandidates: snapshot.knowledgeCandidates,
          });
          const tracedResult = {
            ...result,
            auditEvent: withAuditSourceRefs(result.auditEvent, commandAuditSourceRefs),
          };

          try {
            const receipt = await persistChannelWorkflowIdeaCommandResources({
              idempotencyKey: commandIdempotencyKey,
              messageAuditEvent: messageResult.auditEvent,
              message: messageResult.message,
              repository: resourceRepository,
              result: tracedResult,
              snapshot,
              workspaceId,
            });
            const snapshotPatch = normalizeWorkflowPatchForSnapshot(tracedResult.patch);
            const updatedSnapshot = {
              ...snapshotWithMessage,
              ...snapshotPatch,
              workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, tracedResult.outboxItems),
              auditEvents: pushAuditEvent(snapshotWithMessage.auditEvents, tracedResult.auditEvent),
            };

            return jsonResponse({
              snapshot: updatedSnapshot,
              auditEvents: [messageResult.auditEvent, tracedResult.auditEvent],
              effects: tracedResult.effects,
              message: messageResult.message,
              outboxItems: tracedResult.outboxItems,
              receipts: [receipt],
            });
          } catch (error) {
            if (error instanceof BackendResourceMutationBatchError) {
              await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

              return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
            }

            return jsonResponse({ error: error instanceof Error ? error.message : 'Channel idea command failed.' }, 400);
          }
        }

        const idea =
          snapshot.ideas.find((item) => item.id === body.ideaId) ??
          snapshot.ideas.find((item) => item.sourceChannelId === channelId);

        if (!idea) {
          return jsonResponse({ error: `Idea ${body.ideaId ?? `for channel ${channelId}`} was not found.` }, 404);
        }

        const dossier = buildIdeaResearchDossier(
          idea,
          snapshot.cognitiveDiffs,
          snapshot.knowledgeCandidates,
          commandNow,
        );
        const task = buildChannelCommandResearchTask({
          dossier,
          idea,
          message: messageResult.message,
          now: commandNow,
        });
        const result = applyResearchPlaybookTaskActionQueue({
          actions: snapshot.actions,
          actor: task.ownerRole,
          idea,
          now: commandNow,
          task,
        });
        const tracedResult = {
          ...result,
          auditEvent: withAuditSourceRefs(result.auditEvent, [...commandAuditSourceRefs, `idea:${idea.id}`]),
        };
        const actionId = `action-${task.id}`;

        try {
          const receipt = await persistChannelWorkflowResearchCommandResources({
            actionId,
            idempotencyKey: commandIdempotencyKey,
            messageAuditEvent: messageResult.auditEvent,
            message: messageResult.message,
            repository: resourceRepository,
            result: tracedResult,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(tracedResult.patch);
          const updatedSnapshot = {
            ...snapshotWithMessage,
            ...snapshotPatch,
            workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, tracedResult.outboxItems),
            auditEvents: pushAuditEvent(snapshotWithMessage.auditEvents, tracedResult.auditEvent),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvents: [messageResult.auditEvent, tracedResult.auditEvent],
            effects: tracedResult.effects,
            idempotentReplay: tracedResult.idempotentReplay,
            message: messageResult.message,
            outboxItems: tracedResult.outboxItems,
            receipts: [receipt],
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel research command failed.' }, 400);
        }
      }

      const channelWorkflowGenerationMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/workflow-generations$/,
      );
      if (channelWorkflowGenerationMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          prompt?: string;
          sourceRefs?: unknown;
        }>(request);

        if (!body?.actorId || !body.prompt?.trim()) {
          return jsonResponse({ error: 'actorId and prompt are required.' }, 400);
        }

        const [workspaceId, channelId] = [channelWorkflowGenerationMatch[1], channelWorkflowGenerationMatch[2]];
        const snapshot = await store.getSnapshot(workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const prompt = body.prompt.trim();
        const bodySourceRefs = Array.isArray(body.sourceRefs)
          ? uniqueStrings(
              body.sourceRefs
                .filter((item): item is string => typeof item === 'string')
                .map((item) => item.trim()),
            )
          : [];
        const idempotencyKey =
          request.headers.get('idempotency-key') ??
          `channel-workflow-generation:${workspaceId}:${channelId}:${body.actorId}:${compactResourceBatchId(prompt)}`;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: uniqueStrings([`channel:${channelId}`, `channel-member:${body.actorId}`, ...bodySourceRefs]),
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const existingAuditEvent = snapshot.auditEvents.find(
          (event) =>
            event.action === 'channel_workflow.generation_candidate_created' &&
            event.metadata?.idempotencyKey === idempotencyKey,
        );

        if (existingAuditEvent) {
          return jsonResponse({
            auditEvent: existingAuditEvent,
            candidate: existingAuditEvent.metadata?.candidate,
            idempotentReplay: true,
            snapshot,
          });
        }

        const eventTime = now();
        const modelRunId = `workflow-generation-${compactResourceBatchId(eventTime)}`;
        const baseCandidateSourceRefs = uniqueStrings([`channel:${channelId}`, ...bodySourceRefs]);
        const modelOutput: WorkflowGenerationModelOutput =
          prompt.includes('Jira') || prompt.includes('工单')
            ? {
                id: `generated-${compactResourceBatchId(modelRunId)}`,
                modelRunId,
                prompt,
                sourceRefs: baseCandidateSourceRefs,
                stepDetails: [
                  {
                    config: {
                      checkpoint: {
                        checkpointReason: '审批大模型生成的外部动作。',
                        decisionOptions: ['approved', 'needs_changes', 'rejected'],
                        requiredReviewerRole: 'owner',
                      },
                      riskLevel: 'L3',
                      sourceRefs: [`channel:${channelId}`],
                    },
                    id: 'step-generated-human-checkpoint',
                    label: '负责人审批',
                    type: 'human_checkpoint',
                  },
                  {
                    config: {
                      externalAction: {
                        operation: 'jira.issue.create',
                        payloadSchemaRef: 'jira.issue.create.v1',
                        receiptSchemaRef: 'jira.issue.receipt.v1',
                        targetSystem: 'jira',
                      },
                      humanCheckpointRequired: true,
                      riskLevel: 'L3',
                      sourceRefs: [`channel:${channelId}`],
                    },
                    id: 'step-generated-jira-action',
                    label: '提交 Jira 建单意图',
                    type: 'external_action_request',
                  },
                ],
                steps: ['识别客户风险', '负责人审批', '提交 Jira 建单意图'],
                title: '客户风险 Jira 建单',
                trigger: '消息发布',
              }
            : {
                id: `generated-${compactResourceBatchId(modelRunId)}`,
                modelRunId,
                prompt,
                schedule: {
                  frequency: 'daily',
                  interval: 1,
                  startAt: eventTime,
                  timezone: 'Asia/Shanghai',
                },
                sourceRefs: baseCandidateSourceRefs,
                stepDetails: [
                  {
                    config: {
                      message: '每日摘要：{{event.message_text}}',
                      sourceRefs: [`channel:${channelId}`],
                      variables: ['event.message_text'],
                    },
                    id: 'step-generated-send-message',
                    label: '向频道发送消息',
                    type: 'send_message',
                  },
                ],
                steps: ['筛选频道消息', '向频道发送消息'],
                title: '每日销售风险摘要',
                trigger: '按时间表',
              };
        const normalizedCandidate = normalizeGeneratedWorkflowCandidate(modelOutput);
        const validationIssues = validateGeneratedWorkflowCandidate(normalizedCandidate);
        const riskSummary = summarizeGeneratedWorkflowRisk(normalizedCandidate);
        const candidate: WorkflowGenerationCandidate & {
          riskSummary: ReturnType<typeof summarizeGeneratedWorkflowRisk>;
          validationIssues: ReturnType<typeof validateGeneratedWorkflowCandidate>;
        } = {
          ...normalizedCandidate,
          riskSummary,
          validationIssues,
        };
        const auditEvent: AuditEvent = {
          id: `audit-channel-workflow-generation-${candidate.id}`,
          action: 'channel_workflow.generation_candidate_created',
          actor: actor.name,
          createdAt: eventTime,
          metadata: {
            candidate,
            idempotencyKey,
            modelRunId,
            prompt,
            riskSummary,
            sourceRefs: candidate.sourceRefs,
            validationIssueCodes: validationIssues.map((issue) => issue.code),
          },
          summary: `${actor.name}生成 ${candidate.title} 工作流程候选草稿。`,
          targetId: candidate.id,
          targetType: 'ChannelWorkflowGenerationCandidate',
        };
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
        });

        return jsonResponse({
          auditEvent,
          candidate,
          snapshot: nextSnapshot,
        });
      }

      const channelWorkflowDraftCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/workflow-drafts$/,
      );
      if (channelWorkflowDraftCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          executionPermissions?: unknown;
          schedule?: ChannelWorkflowScheduleConfig;
          scope?: unknown;
          sourceRefs?: unknown;
          status?: string;
          stepDetails?: unknown;
          steps?: unknown;
          title?: string;
          trigger?: string;
        }>(request);

        if (!body?.actorId || typeof body.trigger !== 'string' || !Array.isArray(body.steps)) {
          return jsonResponse({ error: 'actorId, trigger and steps are required.' }, 400);
        }

        const [workspaceId, channelId] = [channelWorkflowDraftCreateMatch[1], channelWorkflowDraftCreateMatch[2]];
        const snapshot = await store.getSnapshot(workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const steps = body.steps.filter((step): step is string => typeof step === 'string' && step.trim().length > 0);
        const stepDetails = normalizeChannelWorkflowStepDetails(body.stepDetails);
        const bodySourceRefs = Array.isArray(body.sourceRefs)
          ? uniqueStrings(
              body.sourceRefs
                .filter((item): item is string => typeof item === 'string')
                .map((item) => item.trim()),
            )
          : [];

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        if (steps.length === 0) {
          return jsonResponse({ error: 'At least one workflow step is required.' }, 400);
        }

        const idempotencyKey =
          request.headers.get('idempotency-key') ??
          `channel-workflow-draft:${workspaceId}:${channelId}:${body.actorId}:${body.trigger}`;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: uniqueStrings([`channel:${channelId}`, `channel-member:${body.actorId}`, ...bodySourceRefs]),
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const eventTime = now();
        const allowedWorkflowDraftStatuses = new Set<ChannelWorkflowDraft['status']>([
          'archived',
          'disabled',
          'draft',
          'published',
        ]);
        const workflowDraftStatus =
          typeof body.status === 'string' &&
          allowedWorkflowDraftStatuses.has(body.status as ChannelWorkflowDraft['status'])
            ? (body.status as ChannelWorkflowDraft['status'])
            : 'draft';
        const { auditEvent, draft } = buildChannelWorkflowDraftSave({
          actor,
          channel,
          existingDrafts: snapshot.channelWorkflowDrafts,
          executionPermissions: body.executionPermissions,
          now: eventTime,
          ...(body.schedule ? { schedule: body.schedule } : {}),
          scope: body.scope,
          sourceRefs: bodySourceRefs,
          status: workflowDraftStatus,
          stepDetails,
          steps,
          title: body.title,
          trigger: body.trigger,
        });
        const existingWorkflowDraft = snapshot.channelWorkflowDrafts.find((candidate) => candidate.id === draft.id);
        const workflowManagerControlledStatuses = new Set<ChannelWorkflowDraft['status']>(['archived', 'disabled']);

        if (existingWorkflowDraft && workflowManagerControlledStatuses.has(workflowDraftStatus)) {
          const managerDecision = buildChannelWorkflowManagerDecision({
            actor,
            channelMembers: snapshot.channelMembers,
            draft: existingWorkflowDraft,
          });

          if (!managerDecision.allowed) {
            return jsonResponse(
              {
                error: managerDecision.reason,
                requiredRole: managerDecision.requiredRoleLabel,
              },
              403,
            );
          }
        }

        const unauthorizedReadChannelIds = findUnauthorizedChannelWorkflowReadChannelIds({
          actor,
          channelMembers: snapshot.channelMembers,
          scope: draft.scope,
        });

        if (unauthorizedReadChannelIds.length > 0) {
          return jsonResponse(
            {
              error: 'Personal workflow read scope contains channels the actor cannot access.',
              unauthorizedChannelIds: unauthorizedReadChannelIds,
            },
            403,
          );
        }

        const generatedWorkflowValidationIssues =
          workflowDraftStatus === 'published' ? validateGeneratedWorkflowDraftForExecution(draft) : [];
        const generatedWorkflowValidationErrors = generatedWorkflowValidationIssues.filter(
          (issue) => issue.severity === 'error',
        );

        if (generatedWorkflowValidationErrors.length > 0) {
          const sourceRefs = uniqueStrings([
            `channel:${channelId}`,
            `channel-workflow-draft:${draft.id}`,
            ...getWorkflowDraftGenerationSourceRefs(draft),
          ]);
          const failureReason = generatedWorkflowValidationFailureReason(generatedWorkflowValidationErrors);
          const reliabilityRecord = buildWorkflowReliabilityRecord({
            createdAt: eventTime,
            idempotencyKey: `workflow-generation-validation:${workspaceId}:${draft.id}:publish`,
            kind: 'generation_validation',
            sourceRefs,
            status: 'failed',
            updatedAt: eventTime,
            workflowDraftId: draft.id,
            workspaceId,
          });
          const nextSnapshot = await store.putSnapshot(workspaceId, {
            ...snapshot,
            workflowReliabilityRecords: upsertWorkflowReliabilityRecord(
              snapshot.workflowReliabilityRecords,
              reliabilityRecord,
            ),
          });

          return jsonResponse(
            {
              error: 'Generated workflow draft has validation errors.',
              reliabilityRecord,
              remediation: buildWorkflowFailureRemediation({
                failureReason,
                remediationAction: 'edit_draft',
                retryAvailable: false,
                sourceRefs,
                workflowDraftId: draft.id,
              }),
              snapshot: nextSnapshot,
              validationIssues: generatedWorkflowValidationIssues,
            },
            422,
          );
        }

        const publishApprovalOutboxItems =
          draft.approval?.status === 'pending'
            ? [
                createChannelWorkflowPublishApprovalOutboxItem(
                  draft,
                  {
                    actorName: actor.name,
                    channelName: channel.name,
                  },
                  eventTime,
                ),
              ]
            : [];
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
          channelWorkflowDrafts: [
            draft,
            ...snapshot.channelWorkflowDrafts.filter((candidate) => candidate.id !== draft.id),
          ],
          workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, publishApprovalOutboxItems),
        });

        return jsonResponse({
          auditEvent,
          draft,
          snapshot: nextSnapshot,
        });
      }

      const channelWorkflowRunCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/workflow-drafts\/([^/]+)\/runs$/,
      );
      if (channelWorkflowRunCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          failureReason?: string;
          inputVariables?: Record<string, unknown>;
          status?: string;
        }>(request);
        const allowedStatuses = ['complete', 'in_progress', 'workflow_error', 'canceled', 'awaiting_user_action'];

        if (!body?.actorId || (body.status && !allowedStatuses.includes(body.status))) {
          return jsonResponse({ error: 'actorId and a valid workflow status are required.' }, 400);
        }

        const [workspaceId, channelId, draftId] = [
          channelWorkflowRunCreateMatch[1],
          channelWorkflowRunCreateMatch[2],
          decodeURIComponent(channelWorkflowRunCreateMatch[3]),
        ];
        const snapshot = await store.getSnapshot(workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const draft = snapshot.channelWorkflowDrafts.find(
          (item) => item.id === draftId && item.channelId === channelId,
        );
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!draft) {
          return jsonResponse({ error: `Workflow draft ${draftId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const executionDecision = buildChannelWorkflowExecutionDecision({
          actor,
          channelMembers: snapshot.channelMembers,
          draft,
        });

        if (!executionDecision.allowed) {
          return jsonResponse(
            {
              deniedStepId: executionDecision.deniedStepId,
              error: executionDecision.reason,
              requiredActorIds: executionDecision.requiredActorIds,
            },
            403,
          );
        }

        const idempotencyKey =
          request.headers.get('idempotency-key') ??
          `channel-workflow-run:${workspaceId}:${channelId}:${draftId}:${body.actorId}:${body.status ?? 'complete'}`;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-workflow-draft:${draftId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const eventTime = now();
        const generatedWorkflowValidationIssues = validateGeneratedWorkflowDraftForExecution(draft);
        const generatedWorkflowValidationErrors = generatedWorkflowValidationIssues.filter(
          (issue) => issue.severity === 'error',
        );

        if (generatedWorkflowValidationErrors.length > 0) {
          const sourceRefs = uniqueStrings([
            `channel:${channelId}`,
            `channel-workflow-draft:${draft.id}`,
            ...getWorkflowDraftGenerationSourceRefs(draft),
          ]);
          const failureReason = generatedWorkflowValidationFailureReason(generatedWorkflowValidationErrors);
          const reliabilityRecord = buildWorkflowReliabilityRecord({
            createdAt: eventTime,
            idempotencyKey: `workflow-generation-validation:${workspaceId}:${draft.id}`,
            kind: 'generation_validation',
            sourceRefs,
            status: 'failed',
            updatedAt: eventTime,
            workflowDraftId: draft.id,
            workspaceId,
          });
          const nextSnapshot = await store.putSnapshot(workspaceId, {
            ...snapshot,
            workflowReliabilityRecords: upsertWorkflowReliabilityRecord(
              snapshot.workflowReliabilityRecords,
              reliabilityRecord,
            ),
          });

          return jsonResponse(
            {
              error: 'Generated workflow draft has validation errors.',
              reliabilityRecord,
              remediation: buildWorkflowFailureRemediation({
                failureReason,
                remediationAction: 'edit_draft',
                retryAvailable: false,
                sourceRefs,
                workflowDraftId: draft.id,
              }),
              snapshot: nextSnapshot,
              validationIssues: generatedWorkflowValidationIssues,
            },
            422,
          );
        }

        const runStatus = (body.status ?? 'complete') as Parameters<typeof buildChannelWorkflowRunRecord>[0]['status'];
        const { auditEvent, run } = buildChannelWorkflowRunRecord({
          actor,
          draft,
          existingRuns: snapshot.channelWorkflowRuns,
          failureReason: body.failureReason,
          inputVariables: body.inputVariables,
          now: eventTime,
          status: runStatus,
        });
        const externalReceipts = createWorkflowExternalStepOutboxItems({
          channelId,
          draft,
          now: eventTime,
          run,
        });
        const workflowRun =
          externalReceipts.length > 0
            ? applyWorkflowExternalStepWaitingState({
                draft,
                run,
              })
            : run;
        const sendMessageEffects =
          workflowRun.status === 'complete'
            ? buildChannelWorkflowSendMessageEffects({
                actor,
                channel,
                draft,
                run: workflowRun,
              })
            : [];
        const postActionEffects =
          workflowRun.status === 'complete'
            ? buildChannelWorkflowPostActionEffects({
                actor,
                channel,
                draft,
                run: workflowRun,
              })
            : { messageEffects: [], rewriteEffects: [], runEffects: [] };
        const createdMessageResults = sendMessageEffects.map((effect) =>
          createBackendChannelMessage({
            actor,
            channel,
            content: effect.content,
            kind: 'message',
            messageId: `message-${channel.id}-${actor.id}-workflow-${run.id}-${effect.stepId}`,
            now: eventTime,
            sourceRefs: effect.sourceRefs,
            workflowActions: effect.workflowActions,
          }),
        );
        const postActionMessageResults = postActionEffects.messageEffects.map((effect) =>
          createBackendChannelMessage({
            actor,
            channel,
            content: effect.content,
            kind: 'message',
            messageId: `message-${channel.id}-${actor.id}-workflow-post-${workflowRun.id}-${effect.actionId}`,
            now: eventTime,
            sourceRefs: effect.sourceRefs,
          }),
        );
        const triggeredRuns: CognitiveOsSnapshot['channelWorkflowRuns'] = [];

        for (const effect of postActionEffects.runEffects) {
          const targetDraft = snapshot.channelWorkflowDrafts.find(
            (candidate) => candidate.id === effect.targetWorkflowDraftId && candidate.channelId === channelId,
          );

          if (!targetDraft || !isChannelWorkflowDraftRunnable(targetDraft)) {
            continue;
          }

          const { run: triggeredRun } = buildChannelWorkflowRunRecord({
            actor,
            draft: targetDraft,
            existingRuns: [...snapshot.channelWorkflowRuns, workflowRun, ...triggeredRuns],
            inputVariables: effect.inputVariables,
            now: eventTime,
            status: 'complete',
          });
          triggeredRuns.push({
            ...triggeredRun,
            sourceRefs: uniqueStrings([
              ...triggeredRun.sourceRefs,
              `channel-workflow-parent-run:${workflowRun.id}`,
              `channel-workflow-post-action:${effect.actionId}`,
              `channel-workflow-step:${effect.stepId}`,
              ...effect.sourceRefs,
            ]),
          });
        }

        const createdMessageResultsWithPostActions = [...createdMessageResults, ...postActionMessageResults];
        const createdMessages = createdMessageResultsWithPostActions.map((result) => result.message);
        const createdMessageAuditEvents = createdMessageResultsWithPostActions.map((result) => result.auditEvent);
        const runAuditEvent =
          createdMessages.length > 0 || externalReceipts.length > 0 || triggeredRuns.length > 0
            ? {
                ...auditEvent,
                metadata: {
                  ...auditEvent.metadata,
                  ...(externalReceipts.length > 0
                    ? {
                        externalReceiptIds: externalReceipts.map((receipt) => receipt.id),
                        status: workflowRun.status,
                        targetSystems: uniqueStrings(externalReceipts.map((receipt) => receipt.targetSystem)),
                      }
                    : {}),
                  generatedMessageIds: createdMessages.map((message) => message.id),
                  ...(postActionEffects.messageEffects.length > 0 ||
                  postActionEffects.rewriteEffects.length > 0 ||
                  postActionEffects.runEffects.length > 0
                    ? {
                        postActionIds: [
                          ...postActionEffects.messageEffects.map((effect) => effect.actionId),
                          ...postActionEffects.rewriteEffects.map((effect) => effect.actionId),
                          ...postActionEffects.runEffects.map((effect) => effect.actionId),
                        ],
                      }
                    : {}),
                  ...(postActionEffects.rewriteEffects.length > 0
                    ? {
                        postActionRewrites: postActionEffects.rewriteEffects.map((effect) => ({
                          actionId: effect.actionId,
                          previousValue: effect.previousValue,
                          stepId: effect.stepId,
                          targetVariableRef: effect.targetVariableRef,
                          value: effect.value,
                        })),
                      }
                    : {}),
                  sourceRefs: uniqueStrings([
                    ...(isStringArray(auditEvent.metadata?.sourceRefs) ? auditEvent.metadata.sourceRefs : []),
                    ...sendMessageEffects.flatMap((effect) => effect.sourceRefs),
                    ...postActionEffects.messageEffects.flatMap((effect) => effect.sourceRefs),
                    ...postActionEffects.rewriteEffects.flatMap((effect) => effect.sourceRefs),
                    ...postActionEffects.runEffects.flatMap((effect) => effect.sourceRefs),
                    ...externalReceipts.flatMap((receipt) =>
                      isStringArray(receipt.payload.sourceRefs) ? receipt.payload.sourceRefs : [],
                    ),
                  ]),
                  stepTypes: uniqueStrings([
                    ...(isStringArray(auditEvent.metadata?.stepTypes) ? auditEvent.metadata.stepTypes : []),
                    ...(createdMessages.length > 0 ? ['send_message'] : []),
                    ...(postActionEffects.rewriteEffects.length > 0 ? ['rewrite_variable'] : []),
                    ...(externalReceipts.length > 0 ? ['external_action_request'] : []),
                  ]),
                  ...(triggeredRuns.length > 0 ? { triggeredWorkflowRunIds: triggeredRuns.map((item) => item.id) } : {}),
                },
              }
            : auditEvent;
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          auditEvents: [runAuditEvent, ...createdMessageAuditEvents, ...snapshot.auditEvents],
          channelMessages: [
            ...createdMessages,
            ...snapshot.channelMessages.filter(
              (message) => !createdMessages.some((createdMessage) => createdMessage.id === message.id),
            ),
          ],
          channelWorkflowRuns: [
            ...triggeredRuns,
            workflowRun,
            ...snapshot.channelWorkflowRuns.filter(
              (candidate) =>
                candidate.id !== workflowRun.id && !triggeredRuns.some((triggeredRun) => triggeredRun.id === candidate.id),
            ),
          ],
          workflowOutboxItems: [
            ...externalReceipts,
            ...snapshot.workflowOutboxItems.filter(
              (candidate) => !externalReceipts.some((receipt) => receipt.id === candidate.id),
            ),
          ],
        });

        return jsonResponse({
          auditEvent: runAuditEvent,
          createdMessages,
          externalReceipts,
          run: workflowRun,
          snapshot: nextSnapshot,
          triggeredRuns,
        });
      }

      const channelWorkflowLinkRunMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/workflow-links\/([^/]+)\/runs$/,
      );
      if (channelWorkflowLinkRunMatch && request.method === 'POST') {
        const body = (await readJsonBody<{
          actorId?: string;
          clickId?: string;
          inputVariables?: Record<string, unknown>;
          sourceRefs?: unknown;
        }>(request)) ?? {};

        if (!body.actorId?.trim()) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        const [workspaceId, channelId, workflowLinkId] = [
          channelWorkflowLinkRunMatch[1],
          channelWorkflowLinkRunMatch[2],
          decodeURIComponent(channelWorkflowLinkRunMatch[3]),
        ];
        const snapshot = await store.getSnapshot(workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const draft = snapshot.channelWorkflowDrafts.find(
          (item) => item.id === workflowLinkId && item.channelId === channelId,
        );
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId?.trim() &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!draft) {
          return jsonResponse({ error: `Workflow link ${workflowLinkId} was not found.` }, 404);
        }

        if (draft.trigger !== '从链接启动') {
          return jsonResponse({ error: 'Workflow link runs require a 从链接启动 trigger.' }, 409);
        }

        if (!isChannelWorkflowDraftRunnable(draft)) {
          return jsonResponse({ error: 'Workflow link must be published before it can run.' }, 409);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const executionDecision = buildChannelWorkflowExecutionDecision({
          actor,
          channelMembers: snapshot.channelMembers,
          draft,
        });

        if (!executionDecision.allowed) {
          return jsonResponse(
            {
              deniedStepId: executionDecision.deniedStepId,
              error: executionDecision.reason,
              requiredActorIds: executionDecision.requiredActorIds,
            },
            403,
          );
        }

        const requestIdempotencyKey = request.headers.get('idempotency-key')?.trim();
        const clickId = requestIdempotencyKey || body.clickId?.trim() || compactResourceBatchId(now());
        const bodySourceRefs = Array.isArray(body.sourceRefs)
          ? uniqueStrings(
              body.sourceRefs
                .filter((item): item is string => typeof item === 'string')
                .map((item) => item.trim()),
            )
          : [];
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey: `channel-workflow-link:${workspaceId}:${channelId}:${workflowLinkId}:${clickId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-workflow-draft:${draft.id}`, `channel-workflow-link:${draft.id}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const result = await runChannelWorkflowEventTriggers({
          actorId: actor.id,
          actorName: actor.name,
          channelId,
          draftIds: [draft.id],
          eventId: `link:${draft.id}:${clickId}`,
          eventSourceRefs: uniqueStrings([
            `channel:${channelId}`,
            `channel-workflow-link:${draft.id}`,
            `channel-workflow-link-click:${clickId}`,
            ...bodySourceRefs,
          ]),
          inputVariables: {
            'link.channel_id': channelId,
            'link.click_id': clickId,
            'link.workflow_draft_id': draft.id,
            ...(body.inputVariables ?? {}),
          },
          now,
          snapshot,
          store,
          trigger: '从链接启动',
          workspaceId,
        });

        return jsonResponse({
          ...result,
          run: result.runs[0],
        });
      }

      const scheduledChannelWorkflowRunMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channel-workflows\/run-scheduled$/,
      );
      if (scheduledChannelWorkflowRunMatch && request.method === 'POST') {
        const workspaceId = scheduledChannelWorkflowRunMatch[1];
        const body = (await readJsonBody<{
          actorId?: string;
          actorName?: string;
          catchUpFrom?: string;
          catchUpTo?: string;
          holidayCalendarDates?: Record<string, unknown>;
          inputVariables?: Record<string, unknown>;
          scheduledAt?: string;
        }>(request)) ?? {};
        const snapshot = await store.getSnapshot(workspaceId);
        const eventTime = now();
        const scheduledAt = body.scheduledAt?.trim() || eventTime;
        const actorId = body.actorId?.trim() || 'workflow-scheduler';
        const holidayCalendarDates = normalizeSchedulerHolidayCalendarDates(body.holidayCalendarDates);
        const scheduledDraftCandidates = snapshot.channelWorkflowDrafts.filter(
          (draft) =>
            isChannelWorkflowDraftRunnable(draft) &&
            draft.trigger === '按时间表' &&
            isChannelWorkflowScheduleDue(draft.schedule, scheduledAt),
        );
        const dueScheduledDrafts = scheduledDraftCandidates.filter((draft) =>
          isChannelWorkflowScheduleDue(draft.schedule, scheduledAt, { holidayCalendarDates }),
        );
        const skippedHolidayDrafts = scheduledDraftCandidates.filter(
          (draft) =>
            draft.schedule?.holidayCalendarSourceRef &&
            !isChannelWorkflowScheduleDue(draft.schedule, scheduledAt, { holidayCalendarDates }),
        );
        const holidayCalendarSourceRefs = uniqueStrings(
          scheduledDraftCandidates.flatMap((draft) =>
            draft.schedule?.holidayCalendarSourceRef ? [draft.schedule.holidayCalendarSourceRef] : [],
          ),
        );
        const scheduledRefForDraft = (draftId: string) => `channel-workflow-schedule:${draftId}:${scheduledAt}`;
        const existingRuns = dueScheduledDrafts.flatMap((draft) =>
          snapshot.channelWorkflowRuns.filter((run) => run.sourceRefs.includes(scheduledRefForDraft(draft.id))),
        );
        const pendingDrafts = dueScheduledDrafts.filter(
          (draft) => !existingRuns.some((run) => run.sourceRefs.includes(scheduledRefForDraft(draft.id))),
        );
        const auditEventId = `audit-channel-workflow-scheduled-batch-${compactResourceBatchId(workspaceId)}-${compactResourceBatchId(scheduledAt)}`;
        const existingAuditEvent = snapshot.auditEvents.find((event) => event.id === auditEventId);
        const scheduledReliabilityIdempotencyKey = `workflow-scheduled-tick:${workspaceId}:${scheduledAt}`;
        const buildScheduledReliabilityRecord = (status: 'recorded' | 'replayed') =>
          buildWorkflowReliabilityRecord({
            createdAt: eventTime,
            idempotencyKey: scheduledReliabilityIdempotencyKey,
            kind: 'scheduled_tick',
            sourceRefs: uniqueStrings([
              `workspace:${workspaceId}`,
              `channel-workflow-schedule:${scheduledAt}`,
              ...(body.catchUpFrom && body.catchUpTo
                ? [`channel-workflow-catch-up:${body.catchUpFrom}:${body.catchUpTo}`]
                : []),
              ...dueScheduledDrafts.map((draft) => `channel-workflow-draft:${draft.id}`),
            ]),
            status,
            updatedAt: eventTime,
            ...(dueScheduledDrafts[0]?.id ? { workflowDraftId: dueScheduledDrafts[0].id } : {}),
            workspaceId,
          });

        if (pendingDrafts.length === 0 && existingAuditEvent) {
          const existingCreatedMessages = findChannelWorkflowRunMessages({
            messages: snapshot.channelMessages,
            runs: existingRuns,
          });
          const existingExternalReceipts = snapshot.workflowOutboxItems.filter((item) =>
            existingRuns.some((run) => item.sourceId === run.id),
          );
          const reliabilityRecord = buildScheduledReliabilityRecord('replayed');
          const replaySnapshot = await store.putSnapshot(workspaceId, {
            ...snapshot,
            workflowReliabilityRecords: upsertWorkflowReliabilityRecord(
              snapshot.workflowReliabilityRecords,
              reliabilityRecord,
            ),
          });

          return jsonResponse({
            auditEvent: existingAuditEvent,
            createdMessages: existingCreatedMessages,
            externalReceipts: existingExternalReceipts,
            idempotentReplay: true,
            reliabilityRecord,
            runs: existingRuns,
            snapshot: replaySnapshot,
          });
        }

        const createdRuns: CognitiveOsSnapshot['channelWorkflowRuns'] = [];
        const createdMessages: CognitiveOsSnapshot['channelMessages'] = [];
        const createdMessageAuditEvents: AuditEvent[] = [];
        const externalReceipts: WorkflowOutboxItem[] = [];
        const runAuditEvents: AuditEvent[] = [];

        for (const draft of pendingDrafts) {
          const channel = snapshot.channels.find((candidate) => candidate.id === draft.channelId);

          if (!channel) {
            continue;
          }

          const schedulerActor: ChannelMember =
            snapshot.channelMembers.find(
              (member) => member.id === actorId && member.channelId === draft.channelId,
            ) ?? {
              id: actorId,
              channelId: draft.channelId,
              isAdmin: true,
              kind: 'human',
              name: body.actorName?.trim() || 'Workflow Scheduler',
              presence: 'online',
              role: 'workflow_scheduler',
            };
          const { auditEvent, run } = buildChannelWorkflowRunRecord({
            actor: schedulerActor,
            draft,
            existingRuns: [...snapshot.channelWorkflowRuns, ...createdRuns],
            inputVariables: body.inputVariables,
            now: eventTime,
            status: 'complete',
          });
          const scheduledRun = {
            ...run,
            sourceRefs: uniqueStrings([
              ...run.sourceRefs,
              scheduledRefForDraft(draft.id),
              `channel-workflow-scheduler:${actorId}`,
            ]),
          };
          const runExternalReceipts = createWorkflowExternalStepOutboxItems({
            channelId: draft.channelId,
            draft,
            now: eventTime,
            run: scheduledRun,
          });
          const workflowRun =
            runExternalReceipts.length > 0
              ? applyWorkflowExternalStepWaitingState({
                  draft,
                  run: scheduledRun,
                })
              : scheduledRun;
          const sendMessageEffects =
            workflowRun.status === 'complete'
              ? buildChannelWorkflowSendMessageEffects({
                  actor: schedulerActor,
                  channel,
                  draft,
                  run: workflowRun,
                })
              : [];
          const createdMessageResults = sendMessageEffects.map((effect) =>
            createBackendChannelMessage({
              actor: schedulerActor,
              channel,
              content: effect.content,
              kind: 'message',
              messageId: `message-${channel.id}-${schedulerActor.id}-workflow-${workflowRun.id}-${effect.stepId}`,
              now: eventTime,
              sourceRefs: effect.sourceRefs,
              workflowActions: effect.workflowActions,
            }),
          );
          const runCreatedMessages = createdMessageResults.map((result) => result.message);
          const runCreatedMessageAuditEvents = createdMessageResults.map((result) => result.auditEvent);
          const runAuditEvent =
            runCreatedMessages.length > 0 || runExternalReceipts.length > 0
              ? {
                  ...auditEvent,
                  metadata: {
                    ...auditEvent.metadata,
                    ...(runExternalReceipts.length > 0
                      ? {
                          externalReceiptIds: runExternalReceipts.map((receipt) => receipt.id),
                          status: workflowRun.status,
                          targetSystems: uniqueStrings(runExternalReceipts.map((receipt) => receipt.targetSystem)),
                        }
                      : {}),
                    generatedMessageIds: runCreatedMessages.map((message) => message.id),
                    sourceRefs: uniqueStrings([
                      ...(isStringArray(auditEvent.metadata?.sourceRefs) ? auditEvent.metadata.sourceRefs : []),
                      ...sendMessageEffects.flatMap((effect) => effect.sourceRefs),
                      ...runExternalReceipts.flatMap((receipt) =>
                        isStringArray(receipt.payload.sourceRefs) ? receipt.payload.sourceRefs : [],
                      ),
                    ]),
                    stepTypes: uniqueStrings([
                      ...(isStringArray(auditEvent.metadata?.stepTypes) ? auditEvent.metadata.stepTypes : []),
                      ...(runCreatedMessages.length > 0 ? ['send_message'] : []),
                      ...(runExternalReceipts.length > 0 ? ['external_action_request'] : []),
                    ]),
                  },
                }
              : auditEvent;

          createdRuns.push(workflowRun);
          createdMessages.push(...runCreatedMessages);
          createdMessageAuditEvents.push(...runCreatedMessageAuditEvents);
          externalReceipts.push(...runExternalReceipts);
          runAuditEvents.push({
            ...runAuditEvent,
            metadata: {
              ...runAuditEvent.metadata,
              scheduledAt,
              scheduledRef: scheduledRefForDraft(draft.id),
              sourceRefs: uniqueStrings([
                ...(isStringArray(runAuditEvent.metadata?.sourceRefs) ? runAuditEvent.metadata.sourceRefs : []),
                ...workflowRun.sourceRefs,
              ]),
              triggeredBy: actorId,
            },
          });
        }

        const allRuns = [...createdRuns, ...existingRuns];
        const existingCreatedMessages = findChannelWorkflowRunMessages({
          messages: snapshot.channelMessages,
          runs: existingRuns,
        });
        const existingExternalReceipts = snapshot.workflowOutboxItems.filter((item) =>
          existingRuns.some((run) => item.sourceId === run.id),
        );
        const allCreatedMessages = [...createdMessages, ...existingCreatedMessages];
        const allExternalReceipts = [...externalReceipts, ...existingExternalReceipts];
        const batchAuditEvent: AuditEvent = {
          id: auditEventId,
          action: 'channel_workflow.scheduled_batch_recorded',
          actor: body.actorName?.trim() || actorId,
          createdAt: eventTime,
          metadata: {
            dueDraftIds: dueScheduledDrafts.map((draft) => draft.id),
            generatedMessageIds: allCreatedMessages.map((message) => message.id),
            ...(holidayCalendarSourceRefs.length > 0 ? { holidayCalendarSourceRefs } : {}),
            scheduledAt,
            scheduledRunIds: allRuns.map((run) => run.id),
            ...(holidayCalendarSourceRefs.length > 0
              ? { skippedHolidayDraftIds: skippedHolidayDrafts.map((draft) => draft.id) }
              : {}),
            sourceRefs: uniqueStrings([
              `workspace:${workspaceId}`,
              ...dueScheduledDrafts.map((draft) => `channel-workflow-draft:${draft.id}`),
              ...skippedHolidayDrafts.map((draft) => `channel-workflow-draft:${draft.id}`),
              ...allRuns.map((run) => `channel-workflow-run:${run.id}`),
            ]),
            triggeredBy: actorId,
          },
          summary: `Workflow Scheduler recorded ${createdRuns.length} scheduled workflow run(s).`,
          targetId: `channel-workflow-schedule:${workspaceId}:${scheduledAt}`,
          targetType: 'ChannelWorkflowSchedule',
        };
        const reliabilityRecord = buildScheduledReliabilityRecord('recorded');
        const nextSnapshot =
          createdRuns.length > 0 || !existingAuditEvent
            ? await store.putSnapshot(workspaceId, {
                ...snapshot,
                auditEvents: [batchAuditEvent, ...runAuditEvents, ...createdMessageAuditEvents, ...snapshot.auditEvents],
                channelMessages: [
                  ...createdMessages,
                  ...snapshot.channelMessages.filter(
                    (message) => !createdMessages.some((createdMessage) => createdMessage.id === message.id),
                  ),
                ],
                channelWorkflowRuns: [
                  ...createdRuns,
                  ...snapshot.channelWorkflowRuns.filter(
                    (run) => !createdRuns.some((createdRun) => createdRun.id === run.id),
                  ),
                ],
                workflowOutboxItems: [
                  ...externalReceipts,
                  ...snapshot.workflowOutboxItems.filter(
                    (item) => !externalReceipts.some((receipt) => receipt.id === item.id),
                  ),
                ],
                workflowReliabilityRecords: upsertWorkflowReliabilityRecord(
                  snapshot.workflowReliabilityRecords,
                  reliabilityRecord,
                ),
              })
            : snapshot;

        return jsonResponse({
          auditEvent: batchAuditEvent,
          createdMessages: allCreatedMessages,
          externalReceipts: allExternalReceipts,
          reliabilityRecord,
          runs: allRuns,
          snapshot: nextSnapshot,
        });
      }

      const webhookChannelWorkflowRunMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channel-workflows\/run-webhook$/,
      );
      if (webhookChannelWorkflowRunMatch && request.method === 'POST') {
        const workspaceId = webhookChannelWorkflowRunMatch[1];
        const body = (await readJsonBody<{
          actorId?: string;
          actorName?: string;
          channelId?: string;
          eventId?: string;
          eventSourceRefs?: unknown;
          inputVariables?: Record<string, unknown>;
          webhookId?: string;
        }>(request)) ?? {};
        const webhookId = body.webhookId?.trim();

        if (!webhookId) {
          return jsonResponse({ error: 'webhookId is required.' }, 400);
        }

        const externalEventId = body.eventId?.trim() || compactResourceBatchId(now());
        const eventSourceRefs = Array.isArray(body.eventSourceRefs)
          ? uniqueStrings(
              body.eventSourceRefs
                .filter((item): item is string => typeof item === 'string')
                .map((item) => item.trim()),
            )
          : [];
        const snapshot = await store.getSnapshot(workspaceId);

        return jsonResponse(
          await runChannelWorkflowEventTriggers({
            actorId: body.actorId?.trim() || 'workflow-webhook',
            actorName: body.actorName?.trim() || 'Workflow Webhook',
            channelId: body.channelId?.trim(),
            eventId: `webhook:${webhookId}:${externalEventId}`,
            eventSourceRefs: uniqueStrings([
              `channel-workflow-webhook:${webhookId}`,
              ...(body.channelId?.trim() ? [`channel:${body.channelId.trim()}`] : []),
              ...eventSourceRefs,
            ]),
            inputVariables: body.inputVariables,
            matchTriggers: ['Webhook 传入'],
            now,
            snapshot,
            store,
            trigger: 'Webhook',
            workspaceId,
          }),
        );
      }

      const eventChannelWorkflowRunMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channel-workflows\/run-event$/,
      );
      if (eventChannelWorkflowRunMatch && request.method === 'POST') {
        const workspaceId = eventChannelWorkflowRunMatch[1];
        const body = (await readJsonBody<{
          actorId?: string;
          actorName?: string;
          channelId?: string;
          eventId?: string;
          eventSourceRefs?: unknown;
          inputVariables?: Record<string, unknown>;
          trigger?: string;
        }>(request)) ?? {};
        const trigger = body.trigger?.trim();
        const eventId = body.eventId?.trim();

        if (!trigger || !eventId) {
          return jsonResponse({ error: 'trigger and eventId are required.' }, 400);
        }

        const snapshot = await store.getSnapshot(workspaceId);
        const eventSourceRefs = Array.isArray(body.eventSourceRefs)
          ? uniqueStrings(
              body.eventSourceRefs
                .filter((item): item is string => typeof item === 'string')
                .map((item) => item.trim()),
            )
          : [];

        return jsonResponse(
          await runChannelWorkflowEventTriggers({
            actorId: body.actorId,
            actorName: body.actorName,
            channelId: body.channelId?.trim(),
            eventId,
            eventSourceRefs,
            inputVariables: body.inputVariables,
            now,
            snapshot,
            store,
            trigger,
            workspaceId,
          }),
        );
      }

      const channelWorkflowAgentRunMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/workflow-runs\/([^/]+)\/agent-runs$/,
      );
      if (channelWorkflowAgentRunMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          kind?: unknown;
          stepId?: string;
        }>(request);

        if (!body?.actorId || typeof body.stepId !== 'string') {
          return jsonResponse({ error: 'actorId and stepId are required.' }, 400);
        }

        const runtimeKind: CognitiveOsAgentRuntimeTaskKind = isAgentRuntimeTaskKind(body.kind)
          ? body.kind
          : 'discussion_intervention';
        const [workspaceId, channelId, runId] = [
          channelWorkflowAgentRunMatch[1],
          channelWorkflowAgentRunMatch[2],
          decodeURIComponent(channelWorkflowAgentRunMatch[3]),
        ];
        const snapshot = await store.getSnapshot(workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const run = snapshot.channelWorkflowRuns.find((item) => item.id === runId && item.channelId === channelId);
        const draft = run
          ? snapshot.channelWorkflowDrafts.find((item) => item.id === run.draftId && item.channelId === channelId)
          : undefined;
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const agentStep = draft?.stepDetails?.find(
          (step) =>
            step.id === body.stepId &&
            [
              'agent_caller',
              'context_injector',
              'human_checkpoint',
              'output_router',
              'external_action_request',
              'evaluation_collector',
            ].includes(step.type),
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!run) {
          return jsonResponse({ error: `Workflow run ${runId} was not found.` }, 404);
        }

        if (!draft) {
          return jsonResponse({ error: `Workflow draft ${run.draftId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        if (!agentStep) {
          return jsonResponse({ error: `Workflow agent step ${body.stepId} was not found.` }, 404);
        }

        const executionDecision = buildChannelWorkflowExecutionDecision({
          actor,
          channelMembers: snapshot.channelMembers,
          draft,
          stepIds: [agentStep.id],
        });

        if (!executionDecision.allowed) {
          return workflowExecutionForbiddenResponse(executionDecision);
        }

        const workflowSourceRefs = uniqueStrings([
          `channel:${channelId}`,
          `channel-workflow-draft:${draft.id}`,
          `channel-workflow-run:${run.id}`,
          `channel-workflow-step:${agentStep.id}`,
          ...(agentStep.config.sourceRefs ?? []),
        ]);
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey:
            request.headers.get('idempotency-key') ??
            `channel-workflow-agent-run:${workspaceId}:${channelId}:${runId}:${agentStep.id}:${body.actorId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: workflowSourceRefs,
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const existingWorkflowAgentAuditEvent = snapshot.auditEvents.find((event) => {
          const metadata = isRecord(event.metadata) ? event.metadata : {};

          return (
            event.action === 'channel_workflow.agent_node_completed' &&
            event.targetId === run.id &&
            metadata.actorId === actor.id &&
            metadata.stepId === agentStep.id
          );
        });

        if (existingWorkflowAgentAuditEvent) {
          const metadata = isRecord(existingWorkflowAgentAuditEvent.metadata)
            ? existingWorkflowAgentAuditEvent.metadata
            : {};
          const existingRuntimeKind = typeof metadata.runtimeKind === 'string' ? metadata.runtimeKind : undefined;

          if (existingRuntimeKind && existingRuntimeKind !== runtimeKind) {
            return jsonResponse(
              {
                error: `Workflow Agent run for step ${agentStep.id} on run ${run.id} was already recorded.`,
              },
              409,
            );
          }

          const existingAgentRunId = typeof metadata.agentRunId === 'string' ? metadata.agentRunId : undefined;
          const existingAgentRun = existingAgentRunId
            ? snapshot.agentRuntimeRuns.find((item) => item.id === existingAgentRunId)
            : undefined;

          if (existingAgentRun) {
            const existingRuntimeAuditEvent = snapshot.auditEvents.find((event) => event.id === existingAgentRun.auditEventId);
            const generatedMessageIds = isStringArray(metadata.generatedMessageIds) ? metadata.generatedMessageIds : [];
            const messagesById = new Map(snapshot.channelMessages.map((message) => [message.id, message]));
            const existingCreatedMessages = uniqueStrings([...existingAgentRun.outputRefs, ...generatedMessageIds]).flatMap(
              (messageId) => {
                const message = messagesById.get(messageId);

                return message ? [message] : [];
              },
            );

            return jsonResponse({
              agentRun: existingAgentRun,
              ...(existingRuntimeAuditEvent ? { auditEvent: existingRuntimeAuditEvent } : {}),
              createdMessages: existingCreatedMessages,
              idempotentReplay: true,
              snapshot,
              workflowAuditEvent: existingWorkflowAgentAuditEvent,
              workflowRun: run,
            });
          }
        }

        const eventTime = now();

        try {
          const runtimeResult = runCognitiveOsAgentRuntimeTask({
            actor: agentStep.config.agent?.agentId,
            channelId,
            kind: runtimeKind,
            now: eventTime,
            requestedBy: actor.id,
            snapshot,
          });
          const agentRun = {
            ...runtimeResult.agentRun,
            approvalStatus: agentStep.config.humanCheckpointRequired ? 'pending' : runtimeResult.agentRun.approvalStatus,
            inputRefs: uniqueStrings([...runtimeResult.agentRun.inputRefs, ...workflowSourceRefs]),
            riskLevel: agentStep.config.riskLevel ?? runtimeResult.agentRun.riskLevel,
          };
          const runtimeSnapshot = {
            ...runtimeResult.snapshot,
            agentRuntimeRuns: [
              agentRun,
              ...runtimeResult.snapshot.agentRuntimeRuns.filter((item) => item.id !== agentRun.id),
            ],
          };
          const agentOutputSummary =
            agentRun.outputSummary?.trim() || runtimeResult.createdMessages.map((message) => message.content).join('\n\n').trim();
          const workflowRunWithAgentVariables = {
            ...run,
            inputVariables: {
              ...(run.inputVariables ?? {}),
              'agent.actor': agentRun.actor,
              'agent.output_ref_count': String(agentRun.outputRefs.length),
              'agent.output_summary': agentOutputSummary,
              'agent.run_id': agentRun.id,
              'agent.status': agentRun.status,
            },
            sourceRefs: uniqueStrings([...run.sourceRefs, `agent-runtime-run:${agentRun.id}`, ...agentRun.outputRefs]),
            stepResults: run.stepResults.map((stepResult) =>
              stepResult.step === agentStep.label || stepResult.step.startsWith(`${agentStep.label}：`)
                ? {
                    completedAt: eventTime,
                    status: 'complete' as const,
                    step: stepResult.step,
                  }
                : stepResult,
            ),
          };
          const sendMessageEffects = buildChannelWorkflowSendMessageEffects({
            actor,
            afterStepId: agentStep.id,
            channel,
            draft,
            run: workflowRunWithAgentVariables,
          });
          const continuationExecutionDecision = buildChannelWorkflowExecutionDecision({
            actor,
            channelMembers: snapshot.channelMembers,
            draft,
            stepIds: uniqueStrings([agentStep.id, ...sendMessageEffects.map((effect) => effect.stepId)]),
          });

          if (!continuationExecutionDecision.allowed) {
            return workflowExecutionForbiddenResponse(continuationExecutionDecision);
          }

          const createdContinuationMessageResults = sendMessageEffects.map((effect) =>
            createBackendChannelMessage({
              actor,
              channel,
              content: effect.content,
              kind: 'message',
              messageId: `message-${channel.id}-${actor.id}-workflow-${workflowRunWithAgentVariables.id}-${effect.stepId}`,
              now: eventTime,
              sourceRefs: effect.sourceRefs,
              workflowActions: effect.workflowActions,
            }),
          );
          const continuationStepIds = new Set(sendMessageEffects.map((effect) => effect.stepId));
          const continuationStepLabels = uniqueStrings(
            (draft.stepDetails ?? [])
              .filter((step) => continuationStepIds.has(step.id))
              .flatMap((step) => {
                const matchingStepLabels = draft.steps.filter(
                  (candidate) => candidate === step.label || candidate.startsWith(`${step.label}：`),
                );

                return matchingStepLabels.length > 0 ? matchingStepLabels : [step.label];
              }),
          );
          const workflowRun = {
            ...workflowRunWithAgentVariables,
            stepResults: workflowRunWithAgentVariables.stepResults.map((stepResult) =>
              continuationStepLabels.includes(stepResult.step)
                ? {
                    completedAt: eventTime,
                    status: 'complete' as const,
                    step: stepResult.step,
                  }
                : stepResult,
            ),
          };
          const workflowAuditEvent: AuditEvent = {
            id: `audit-channel-workflow-agent-node-completed-${run.id}-${agentStep.id}-${compactResourceBatchId(eventTime)}`,
            action: 'channel_workflow.agent_node_completed',
            actor: actor.name,
            createdAt: eventTime,
            metadata: {
              actorId: actor.id,
              agentRunId: agentRun.id,
              ...(createdContinuationMessageResults.length > 0
                ? { generatedMessageIds: createdContinuationMessageResults.map((item) => item.message.id) }
                : {}),
              runtimeKind,
              sourceRefs: uniqueStrings([
                ...workflowSourceRefs,
                ...sendMessageEffects.flatMap((effect) => effect.sourceRefs),
              ]),
              stepId: agentStep.id,
              stepTypes: uniqueStrings([agentStep.type, ...(sendMessageEffects.length > 0 ? ['send_message'] : [])]),
              stepType: agentStep.type,
            },
            summary: `${actor.name}运行 ${draft.title} 的 Agent 步骤：${agentStep.label}。`,
            targetId: run.id,
            targetType: 'ChannelWorkflowRun',
          };
          const agentRuntimeResult = {
            ...runtimeResult,
            agentRun,
            snapshot: runtimeSnapshot,
          };
          const receipt = await persistAgentRuntimeResources({
            repository: resourceRepository,
            result: agentRuntimeResult,
            snapshot,
            workspaceId,
          });
          const nextSnapshot = await store.putSnapshot(workspaceId, {
            ...runtimeSnapshot,
            auditEvents: [
              workflowAuditEvent,
              ...createdContinuationMessageResults.map((item) => item.auditEvent),
              ...runtimeSnapshot.auditEvents,
            ],
            channelMessages: [
              ...createdContinuationMessageResults.map((item) => item.message),
              ...runtimeSnapshot.channelMessages.filter(
                (message) =>
                  !createdContinuationMessageResults.some((createdMessage) => createdMessage.message.id === message.id),
              ),
            ],
            channelWorkflowRuns: [
              workflowRun,
              ...runtimeSnapshot.channelWorkflowRuns.filter((item) => item.id !== workflowRun.id),
            ],
          });

          return jsonResponse({
            agentRun,
            auditEvent: runtimeResult.auditEvent,
            createdMessages: [
              ...runtimeResult.createdMessages,
              ...createdContinuationMessageResults.map((item) => item.message),
            ],
            receipt,
            snapshot: nextSnapshot,
            workflowAuditEvent,
            workflowRun,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Workflow agent run failed.' }, 400);
        }
      }

      const channelWorkflowCheckpointDecisionMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/workflow-runs\/([^/]+)\/checkpoints\/([^/]+)\/decision$/,
      );
      if (channelWorkflowCheckpointDecisionMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          comment?: unknown;
          decision?: unknown;
          editedPayloadRefs?: unknown;
          selectedActionSuggestionIds?: unknown;
        }>(request);
        const allowedDecisions = ['approved', 'needs_changes', 'rejected'] as const;
        const decision =
          typeof body?.decision === 'string' && allowedDecisions.includes(body.decision as (typeof allowedDecisions)[number])
            ? (body.decision as (typeof allowedDecisions)[number])
            : undefined;

        if (!body?.actorId || !decision) {
          return jsonResponse({ error: 'actorId and decision are required.' }, 400);
        }

        const [workspaceId, channelId, runId, checkpointId] = [
          channelWorkflowCheckpointDecisionMatch[1],
          channelWorkflowCheckpointDecisionMatch[2],
          decodeURIComponent(channelWorkflowCheckpointDecisionMatch[3]),
          decodeURIComponent(channelWorkflowCheckpointDecisionMatch[4]),
        ];
        const snapshot = await store.getSnapshot(workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const run = snapshot.channelWorkflowRuns.find((item) => item.id === runId && item.channelId === channelId);
        const draft = run
          ? snapshot.channelWorkflowDrafts.find((item) => item.id === run.draftId && item.channelId === channelId)
          : undefined;
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const checkpointStep = draft?.stepDetails?.find(
          (step) => step.id === checkpointId && (step.type === 'human_checkpoint' || step.type === 'request_approval'),
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!run) {
          return jsonResponse({ error: `Workflow run ${runId} was not found.` }, 404);
        }

        if (!draft) {
          return jsonResponse({ error: `Workflow draft ${run.draftId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        if (!checkpointStep) {
          return jsonResponse({ error: `Workflow checkpoint ${checkpointId} was not found.` }, 404);
        }

        const executionDecision = buildChannelWorkflowExecutionDecision({
          actor,
          channelMembers: snapshot.channelMembers,
          draft,
          stepIds: [checkpointStep.id],
        });

        if (!executionDecision.allowed) {
          return workflowExecutionForbiddenResponse(executionDecision);
        }

        const selectedActionSuggestionIds = isStringArray(body.selectedActionSuggestionIds)
          ? uniqueStrings(body.selectedActionSuggestionIds.map((item) => item.trim()))
          : [];
        const editedPayloadRefs = isStringArray(body.editedPayloadRefs)
          ? uniqueStrings(body.editedPayloadRefs.map((item) => item.trim()))
          : [];
        const comment = typeof body.comment === 'string' ? body.comment.trim() : undefined;
        const sourceRefs = uniqueStrings([
          `channel:${channelId}`,
          `channel-workflow-draft:${draft.id}`,
          `channel-workflow-run:${run.id}`,
          `channel-workflow-step:${checkpointStep.id}`,
          ...(checkpointStep.config.sourceRefs ?? []),
        ]);
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey:
            request.headers.get('idempotency-key') ??
            `channel-workflow-checkpoint:${workspaceId}:${runId}:${checkpointId}:${body.actorId}:${decision}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs,
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const existingCheckpointAuditEvent = snapshot.auditEvents.find((event) => {
          const metadata = isRecord(event.metadata) ? event.metadata : {};

          return (
            event.action === 'channel_workflow.checkpoint_decided' &&
            event.targetId === run.id &&
            metadata.actorId === actor.id &&
            metadata.checkpointId === checkpointId &&
            metadata.workflowRunId === run.id
          );
        });

        if (existingCheckpointAuditEvent) {
          const metadata = isRecord(existingCheckpointAuditEvent.metadata) ? existingCheckpointAuditEvent.metadata : {};
          const metadataString = (value: unknown) =>
            typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
          const metadataStringArray = (value: unknown) =>
            Array.isArray(value)
              ? uniqueStrings(value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()))
              : [];
          const sortedStrings = (values: string[]) => [...values].sort();
          const sameStringSet = (left: string[], right: string[]) => {
            const sortedLeft = sortedStrings(left);
            const sortedRight = sortedStrings(right);

            return sortedLeft.length === sortedRight.length && sortedLeft.every((value, index) => value === sortedRight[index]);
          };
          const hasConflictingCheckpointDecision =
            metadataString(metadata.decision) !== decision ||
            metadataString(metadata.comment) !== (comment && comment.length > 0 ? comment : undefined) ||
            !sameStringSet(metadataStringArray(metadata.editedPayloadRefs), editedPayloadRefs) ||
            !sameStringSet(metadataStringArray(metadata.selectedActionSuggestionIds), selectedActionSuggestionIds);

          if (hasConflictingCheckpointDecision) {
            return jsonResponse(
              {
                error: `Workflow checkpoint ${checkpointId} decision for run ${run.id} was already recorded.`,
              },
              409,
            );
          }

          const relatedRouteAuditEvents = snapshot.auditEvents.filter((event) => {
            const routeMetadata = isRecord(event.metadata) ? event.metadata : {};

            return (
              (event.action === 'channel_workflow.output_routed' ||
                event.action === 'channel_workflow.external_action_submitted') &&
              event.targetId === run.id &&
              routeMetadata.actorId === actor.id &&
              routeMetadata.workflowRunId === run.id
            );
          });
          const readMetadataIds = (key: string) =>
            uniqueStrings(
              [existingCheckpointAuditEvent, ...relatedRouteAuditEvents].flatMap((event) => {
                const routeMetadata = isRecord(event.metadata) ? event.metadata : {};
                const values = routeMetadata[key];

                return Array.isArray(values)
                  ? values.filter((value): value is string => typeof value === 'string').map((value) => value.trim())
                  : [];
              }),
            );
          const findByIds = <T extends { id: string }>(items: T[], ids: string[]) =>
            ids.flatMap((id) => items.find((item) => item.id === id) ?? []);
          const createdMessages = findByIds(
            snapshot.channelMessages,
            uniqueStrings([...readMetadataIds('createdMessageIds'), ...readMetadataIds('generatedMessageIds')]),
          );
          const createdCanvasBlocks = findByIds(snapshot.channelCanvasBlocks, readMetadataIds('createdCanvasBlockIds'));
          const createdListItems = findByIds(snapshot.channelListItems, readMetadataIds('createdListItemIds'));
          const createdOpportunities = findByIds(snapshot.opportunities, readMetadataIds('createdOpportunityIds'));
          const externalReceipts = findByIds(snapshot.workflowOutboxItems, readMetadataIds('externalReceiptIds'));

          return jsonResponse({
            auditEvent: existingCheckpointAuditEvent,
            createdCanvasBlocks,
            createdListItems,
            createdMessages,
            createdOpportunities,
            externalReceipts,
            idempotentReplay: true,
            routeAuditEvents: relatedRouteAuditEvents,
            snapshot,
            workflowRun: run,
          });
        }

        const eventTime = now();
        const matchesCheckpointStep = (stepName: string) =>
          stepName === checkpointStep.label || stepName.startsWith(`${checkpointStep.label}：`);
        const checkpointStepIndex = run.stepResults.findIndex((stepResult) => matchesCheckpointStep(stepResult.step));

        if (checkpointStepIndex < 0) {
          return jsonResponse({ error: `Workflow run step for checkpoint ${checkpointId} was not found.` }, 404);
        }

        let nextStepResults =
          decision === 'approved'
            ? run.stepResults.map((stepResult) =>
                matchesCheckpointStep(stepResult.step)
                  ? {
                      completedAt: eventTime,
                      status: 'complete' as const,
                      step: stepResult.step,
                    }
                  : stepResult,
              )
            : decision === 'needs_changes'
              ? run.stepResults.map((stepResult, index) => {
                  if (matchesCheckpointStep(stepResult.step)) {
                    return { status: 'awaiting_user_action' as const, step: stepResult.step };
                  }

                  if (index > checkpointStepIndex) {
                    return { status: 'skipped' as const, step: stepResult.step };
                  }

                  return stepResult;
                })
              : run.stepResults.map((stepResult, index) => {
                  if (matchesCheckpointStep(stepResult.step)) {
                    return {
                      completedAt: eventTime,
                      status: 'canceled' as const,
                      step: stepResult.step,
                    };
                  }

                  if (index > checkpointStepIndex) {
                    return { status: 'skipped' as const, step: stepResult.step };
                  }

                  return stepResult;
                });
        const selectedRouteIds = new Set(selectedActionSuggestionIds);
        const routeSelections =
          decision === 'approved' && selectedRouteIds.size > 0
            ? (draft.stepDetails ?? []).flatMap<WorkflowRouteSelection>((step) =>
                step.type === 'output_router'
                  ? (step.config.routes ?? [])
                      .filter((route) => selectedRouteIds.has(route.id))
                      .map((route) => ({ route, step }))
                  : [],
              )
            : [];
        const { agentRun, outputText } = resolveWorkflowAgentOutputText(snapshot, run.id);
        const localRouteSelections = routeSelections.filter(({ route }) => isWorkflowLocalRouteTarget(route.target));
        const externalRouteSelections = routeSelections.filter(({ route }) => isWorkflowExternalRouteTarget(route.target));
        const routeStepIds = uniqueStrings(routeSelections.map(({ step }) => step.id));
        const routeStepLabels = uniqueStrings(routeSelections.map(({ step }) => step.label));
        const routeMatchesStepResult = (stepName: string) =>
          routeStepLabels.some((label) => stepName === label || stepName.startsWith(`${label}：`));
        const createdMessageResults = localRouteSelections.flatMap(({ route, step }) => {
          if (route.target !== 'message') {
            return [];
          }

          const routeSourceRefs = workflowRouteSourceRefs({
            agentRunId: agentRun?.id,
            channelId,
            draftId: draft.id,
            route,
            runId: run.id,
            step,
          });

          return [
            createBackendChannelMessage({
              actor,
              channel,
              content: outputText,
              kind: 'message',
              messageId: `message-${channel.id}-${actor.id}-workflow-route-${compactResourceBatchId(run.id)}-${compactResourceBatchId(route.id)}`,
              now: eventTime,
              sourceRefs: routeSourceRefs,
            }),
          ];
        });
        const createdMessages = createdMessageResults.map((result) => result.message);
        const createdCanvasBlocks = localRouteSelections.flatMap<ChannelCanvasBlock>(({ route, step }) => {
          if (route.target !== 'canvas') {
            return [];
          }

          const canvas =
            snapshot.channelCanvases.find(
              (candidate) => candidate.id === route.targetRef && candidate.channelId === channelId,
            ) ?? snapshot.channelCanvases.find((candidate) => candidate.channelId === channelId);

          if (!canvas) {
            return [];
          }

          return [
            buildWorkflowCanvasBlock({
              actor,
              canvas,
              existingBlocks: snapshot.channelCanvasBlocks,
              now: eventTime,
              outputText,
              route,
              sourceRefs: workflowRouteSourceRefs({
                agentRunId: agentRun?.id,
                channelId,
                draftId: draft.id,
                route,
                runId: run.id,
                step,
              }),
            }),
          ];
        });
        const createdListItems = localRouteSelections.flatMap<ChannelListItem>(({ route, step }) => {
          if (route.target !== 'list_item') {
            return [];
          }

          const list =
            snapshot.channelLists.find((candidate) => candidate.id === route.targetRef && candidate.channelId === channelId) ??
            snapshot.channelLists.find((candidate) => candidate.channelId === channelId);

          if (!list) {
            return [];
          }

          return [
            buildWorkflowListItem({
              actor,
              existingItems: snapshot.channelListItems,
              list,
              now: eventTime,
              outputText,
              route,
              sourceRefs: workflowRouteSourceRefs({
                agentRunId: agentRun?.id,
                channelId,
                draftId: draft.id,
                route,
                runId: run.id,
                step,
              }),
            }),
          ];
        });
        const createdOpportunities = localRouteSelections.flatMap<Opportunity>(({ route, step }) => {
          if (route.target !== 'opportunity_draft') {
            return [];
          }

          return [
            buildWorkflowOpportunityDraft({
              channelId,
              draftTitle: draft.title,
              now: eventTime,
              outputText,
              route,
              runId: run.id,
              sourceRefs: workflowRouteSourceRefs({
                agentRunId: agentRun?.id,
                channelId,
                draftId: draft.id,
                route,
                runId: run.id,
                step,
              }),
            }),
          ];
        });
        const externalActionStep = (draft.stepDetails ?? []).find((step) => step.type === 'external_action_request');
        const externalReceipts = externalRouteSelections.map<WorkflowExternalReceipt>(({ route, step }) => {
          const targetSystem = normalizeWorkflowExternalTargetSystem(route, externalActionStep);
          const operation = externalActionStep?.config.externalAction?.operation.trim() || route.target;

          return {
            id: `workflow-external-receipt-${compactResourceBatchId(run.id)}-${compactResourceBatchId(route.id)}-${compactResourceBatchId(eventTime)}`,
            ...(agentRun?.id ? { agentRunId: agentRun.id } : {}),
            idempotencyKey: route.idempotencyKey,
            operation,
            payloadRef: route.payloadRef,
            routeId: route.id,
            sourceRefs: workflowRouteSourceRefs({
              agentRunId: agentRun?.id,
              channelId,
              draftId: draft.id,
              route,
              runId: run.id,
              step,
            }),
            status: 'queued',
            submittedAt: eventTime,
            targetSystem,
            workflowRunId: run.id,
          };
        });
        const externalOutboxItems = externalReceipts.map<WorkflowOutboxItem>((receipt) => ({
          id: receipt.id,
          attempts: 0,
          createdAt: eventTime,
          idempotencyKey: receipt.idempotencyKey,
          kind: 'external_action',
          maxAttempts: 3,
          payload: {
            agentRunId: receipt.agentRunId,
            channelId,
            operation: receipt.operation,
            payloadPreview: outputText,
            payloadRef: receipt.payloadRef,
            routeId: receipt.routeId,
            sourceRefs: receipt.sourceRefs,
            workflowDraftId: draft.id,
            ...(externalActionStep?.label ? { workflowStepLabel: externalActionStep.label } : {}),
            workflowRunId: run.id,
          },
          sourceId: run.id,
          sourceType: 'ChannelWorkflowRun',
          status: 'queued',
          summary: `Workflow Agent 外部动作意图等待 ${receipt.targetSystem} 回执。`,
          targetSystem: receipt.targetSystem,
          updatedAt: eventTime,
        }));

        if (decision === 'approved' && routeStepIds.length > 0) {
          nextStepResults = nextStepResults.map((stepResult) =>
            routeMatchesStepResult(stepResult.step)
              ? {
                  completedAt: eventTime,
                  status: 'complete' as const,
                  step: stepResult.step,
                }
              : stepResult,
          );
        }

        if (decision === 'approved' && externalReceipts.length > 0 && externalActionStep) {
          const matchesExternalActionStep = (stepName: string) =>
            stepName === externalActionStep.label || stepName.startsWith(`${externalActionStep.label}：`);

          nextStepResults = nextStepResults.map((stepResult) =>
            matchesExternalActionStep(stepResult.step) &&
            stepResult.status !== 'complete' &&
            stepResult.status !== 'skipped'
              ? {
                  status: 'waiting_external_receipt' as const,
                  step: stepResult.step,
                }
              : stepResult,
          );
        }

        const checkpointInputVariables = {
          ...(run.inputVariables ?? {}),
          'checkpoint.decision': decision,
          ...(comment ? { 'checkpoint.comment': comment } : {}),
          ...(editedPayloadRefs.length > 0 ? { 'checkpoint.edited_payload_refs': editedPayloadRefs.join(',') } : {}),
          'checkpoint.reviewer': actor.name,
          'checkpoint.reviewer_id': actor.id,
          ...(selectedActionSuggestionIds.length > 0
            ? { 'checkpoint.selected_action_ids': selectedActionSuggestionIds.join(',') }
            : {}),
        };
        const workflowRunWithCheckpointVariables = {
          ...run,
          inputVariables: checkpointInputVariables,
          sourceRefs: uniqueStrings([...run.sourceRefs, ...sourceRefs]),
          stepResults: nextStepResults,
        };
        const checkpointSendMessageEffects =
          decision === 'approved'
            ? buildChannelWorkflowSendMessageEffects({
                actor,
                afterStepId: checkpointStep.id,
                channel,
                draft,
                run: workflowRunWithCheckpointVariables,
              })
            : [];
        const checkpointMessageResults = checkpointSendMessageEffects.map((effect) =>
          createBackendChannelMessage({
            actor,
            channel,
            content: effect.content,
            kind: 'message',
            messageId: `message-${channel.id}-${actor.id}-workflow-${run.id}-${effect.stepId}`,
            now: eventTime,
            sourceRefs: effect.sourceRefs,
            workflowActions: effect.workflowActions,
          }),
        );
        const checkpointContinuationStepIds = new Set(checkpointSendMessageEffects.map((effect) => effect.stepId));
        const checkpointContinuationStepLabels = uniqueStrings(
          (draft.stepDetails ?? [])
            .filter((step) => checkpointContinuationStepIds.has(step.id))
            .flatMap((step) => {
              const matchingStepLabels = draft.steps.filter(
                (candidate) => candidate === step.label || candidate.startsWith(`${step.label}：`),
              );

              return matchingStepLabels.length > 0 ? matchingStepLabels : [step.label];
            }),
        );
        const checkpointExecutionStepIds = uniqueStrings([
          checkpointStep.id,
          ...routeStepIds,
          ...(externalReceipts.length > 0 && externalActionStep ? [externalActionStep.id] : []),
          ...checkpointSendMessageEffects.map((effect) => effect.stepId),
        ]);
        const continuationExecutionDecision = buildChannelWorkflowExecutionDecision({
          actor,
          channelMembers: snapshot.channelMembers,
          draft,
          stepIds: checkpointExecutionStepIds,
        });

        if (!continuationExecutionDecision.allowed) {
          return workflowExecutionForbiddenResponse(continuationExecutionDecision);
        }

        if (decision === 'approved' && checkpointContinuationStepLabels.length > 0) {
          nextStepResults = nextStepResults.map((stepResult) =>
            checkpointContinuationStepLabels.includes(stepResult.step)
              ? {
                  completedAt: eventTime,
                  status: 'complete' as const,
                  step: stepResult.step,
                }
              : stepResult,
          );
        }

        const routeAuditEvents: AuditEvent[] = [
          ...(localRouteSelections.length > 0
            ? [
                {
                  id: `audit-channel-workflow-output-routed-${run.id}-${compactResourceBatchId(eventTime)}`,
                  action: 'channel_workflow.output_routed' as const,
                  actor: actor.name,
                  createdAt: eventTime,
                  metadata: {
                    actorId: actor.id,
                    agentRunId: agentRun?.id,
                    channelId,
                    createdCanvasBlockIds: createdCanvasBlocks.map((block) => block.id),
                    createdListItemIds: createdListItems.map((item) => item.id),
                    createdMessageIds: createdMessages.map((message) => message.id),
                    createdOpportunityIds: createdOpportunities.map((opportunity) => opportunity.id),
                    routedRouteIds: localRouteSelections.map(({ route }) => route.id),
                    routedTargets: uniqueStrings(localRouteSelections.map(({ route }) => route.target)),
                    sourceRefs: uniqueStrings(localRouteSelections.flatMap(({ route, step }) =>
                      workflowRouteSourceRefs({
                        agentRunId: agentRun?.id,
                        channelId,
                        draftId: draft.id,
                        route,
                        runId: run.id,
                        step,
                      }),
                    )),
                    workflowDraftId: draft.id,
                    workflowRunId: run.id,
                    workspaceId,
                  },
                  summary: `${actor.name}将 ${draft.title} 的 Agent 输出路由到 SignalHub 本地工件。`,
                  targetId: run.id,
                  targetType: 'ChannelWorkflowRun' as const,
                },
              ]
            : []),
          ...(externalReceipts.length > 0
            ? [
                {
                  id: `audit-channel-workflow-external-action-submitted-${run.id}-${compactResourceBatchId(eventTime)}`,
                  action: 'channel_workflow.external_action_submitted' as const,
                  actor: actor.name,
                  createdAt: eventTime,
                  metadata: {
                    actorId: actor.id,
                    agentRunId: agentRun?.id,
                    channelId,
                    externalReceiptIds: externalReceipts.map((receipt) => receipt.id),
                    routedRouteIds: externalReceipts.map((receipt) => receipt.routeId),
                    routedTargets: uniqueStrings(externalRouteSelections.map(({ route }) => route.target)),
                    sourceRefs: uniqueStrings(externalReceipts.flatMap((receipt) => receipt.sourceRefs)),
                    targetSystems: uniqueStrings(externalReceipts.map((receipt) => receipt.targetSystem)),
                    workflowDraftId: draft.id,
                    workflowRunId: run.id,
                    workspaceId,
                  },
                  summary: `${actor.name}提交 ${draft.title} 的外部动作意图，等待回执。`,
                  targetId: run.id,
                  targetType: 'ChannelWorkflowRun' as const,
                },
              ]
            : []),
        ];
        const allCreatedMessageResults = [...createdMessageResults, ...checkpointMessageResults];
        const allCreatedMessages = allCreatedMessageResults.map((result) => result.message);
        const allCreatedMessageAuditEvents = allCreatedMessageResults.map((result) => result.auditEvent);
        const hasOpenStep = nextStepResults.some(
          (stepResult) => stepResult.status !== 'complete' && stepResult.status !== 'skipped',
        );
        const workflowRun =
          decision === 'rejected'
            ? {
                ...workflowRunWithCheckpointVariables,
                completedAt: eventTime,
                failureReason: comment || 'Workflow checkpoint was rejected.',
                retryAvailable: false,
                status: 'canceled' as const,
                stepResults: nextStepResults,
              }
            : decision === 'needs_changes'
              ? {
                  ...workflowRunWithCheckpointVariables,
                  completedAt: undefined,
                  failureReason: comment || undefined,
                  retryAvailable: false,
                  status: 'awaiting_user_action' as const,
                  stepResults: nextStepResults,
                }
              : {
                  ...workflowRunWithCheckpointVariables,
                  completedAt: hasOpenStep ? undefined : eventTime,
                  failureReason: undefined,
                  retryAvailable: false,
                  status: hasOpenStep ? ('in_progress' as const) : ('complete' as const),
                  stepResults: nextStepResults,
                };
        const auditEvent: AuditEvent = {
          id: `audit-channel-workflow-checkpoint-decided-${run.id}-${checkpointStep.id}-${compactResourceBatchId(eventTime)}`,
          action: 'channel_workflow.checkpoint_decided',
          actor: actor.name,
          createdAt: eventTime,
          metadata: {
            actorId: actor.id,
            channelId,
            checkpointId,
            ...(comment ? { comment } : {}),
            decision,
            ...(editedPayloadRefs.length > 0 ? { editedPayloadRefs } : {}),
            permissionScope: checkpointStep.config.permissionScope ?? [],
            riskLevel: checkpointStep.config.riskLevel,
            ...(selectedActionSuggestionIds.length > 0 ? { selectedActionSuggestionIds } : {}),
            ...(checkpointMessageResults.length > 0
              ? { generatedMessageIds: checkpointMessageResults.map((result) => result.message.id) }
              : {}),
            sourceRefs: uniqueStrings([
              ...sourceRefs,
              ...checkpointSendMessageEffects.flatMap((effect) => effect.sourceRefs),
            ]),
            stepId: checkpointStep.id,
            stepTypes: uniqueStrings([checkpointStep.type, ...(checkpointSendMessageEffects.length > 0 ? ['send_message'] : [])]),
            workflowDraftId: draft.id,
            workflowRunId: run.id,
            workspaceId,
          },
          summary: `${actor.name}提交 ${draft.title} 的人工检查点决策：${decision}。`,
          targetId: run.id,
          targetType: 'ChannelWorkflowRun',
        };
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          auditEvents: [auditEvent, ...routeAuditEvents, ...allCreatedMessageAuditEvents, ...snapshot.auditEvents],
          channelCanvasBlocks: [
            ...createdCanvasBlocks,
            ...snapshot.channelCanvasBlocks.filter(
              (candidate) => !createdCanvasBlocks.some((createdBlock) => createdBlock.id === candidate.id),
            ),
          ],
          channelListItems: [
            ...createdListItems,
            ...snapshot.channelListItems.filter(
              (candidate) => !createdListItems.some((createdItem) => createdItem.id === candidate.id),
            ),
          ],
          channelMessages: [
            ...allCreatedMessages,
            ...snapshot.channelMessages.filter(
              (candidate) => !allCreatedMessages.some((createdMessage) => createdMessage.id === candidate.id),
            ),
          ],
          channelWorkflowRuns: [
            workflowRun,
            ...snapshot.channelWorkflowRuns.filter((candidate) => candidate.id !== workflowRun.id),
          ],
          opportunities: [
            ...createdOpportunities,
            ...snapshot.opportunities.filter(
              (candidate) => !createdOpportunities.some((createdOpportunity) => createdOpportunity.id === candidate.id),
            ),
          ],
          workflowOutboxItems: [
            ...externalOutboxItems,
            ...snapshot.workflowOutboxItems.filter(
              (candidate) => !externalOutboxItems.some((outboxItem) => outboxItem.id === candidate.id),
            ),
          ],
        });

        return jsonResponse({
          auditEvent,
          createdCanvasBlocks,
          createdListItems,
          createdMessages: allCreatedMessages,
          createdOpportunities,
          externalReceipts,
          routeAuditEvents,
          snapshot: nextSnapshot,
          workflowRun,
        });
      }

      const channelWorkflowAgentEvaluationMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/workflow-runs\/([^/]+)\/agent-evaluations$/,
      );
      if (channelWorkflowAgentEvaluationMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          agentRunId?: unknown;
          critique?: unknown;
          improvementSuggestion?: unknown;
          rating?: unknown;
          recommendation?: unknown;
        }>(request);

        if (!body?.actorId || typeof body.agentRunId !== 'string') {
          return jsonResponse({ error: 'actorId and agentRunId are required.' }, 400);
        }

        const [workspaceId, channelId, runId] = [
          channelWorkflowAgentEvaluationMatch[1],
          channelWorkflowAgentEvaluationMatch[2],
          decodeURIComponent(channelWorkflowAgentEvaluationMatch[3]),
        ];
        const snapshot = await store.getSnapshot(workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const run = snapshot.channelWorkflowRuns.find((item) => item.id === runId && item.channelId === channelId);
        const draft = run
          ? snapshot.channelWorkflowDrafts.find((item) => item.id === run.draftId && item.channelId === channelId)
          : undefined;
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const agentRun = snapshot.agentRuntimeRuns.find((item) => item.id === body.agentRunId);

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!run) {
          return jsonResponse({ error: `Workflow run ${runId} was not found.` }, 404);
        }

        if (!draft) {
          return jsonResponse({ error: `Workflow draft ${run.draftId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        if (!agentRun || !agentRun.inputRefs.includes(`channel-workflow-run:${run.id}`)) {
          return jsonResponse({ error: `Workflow agent run ${body.agentRunId} was not found.` }, 404);
        }

        const evaluationStepIds = (draft.stepDetails ?? [])
          .filter((step) => step.type === 'evaluation_collector')
          .map((step) => step.id);
        const executionDecision = buildChannelWorkflowExecutionDecision({
          actor,
          channelMembers: snapshot.channelMembers,
          draft,
          stepIds: evaluationStepIds,
        });

        if (!executionDecision.allowed) {
          return workflowExecutionForbiddenResponse(executionDecision);
        }

        const rating = typeof body.rating === 'string' ? body.rating.trim() : undefined;
        const critique = typeof body.critique === 'string' ? body.critique.trim() : undefined;
        const recommendation = typeof body.recommendation === 'string' ? body.recommendation.trim() : undefined;
        const improvementSuggestion =
          typeof body.improvementSuggestion === 'string' ? body.improvementSuggestion.trim() : undefined;
        const sourceRefs = uniqueStrings([
          `channel:${channelId}`,
          `channel-workflow-draft:${draft.id}`,
          `channel-workflow-run:${run.id}`,
          `agent-runtime-run:${agentRun.id}`,
          ...agentRun.inputRefs,
        ]);
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey:
            request.headers.get('idempotency-key') ??
            `channel-workflow-agent-evaluation:${workspaceId}:${runId}:${agentRun.id}:${body.actorId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs,
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const existingEvaluationAuditEvent = snapshot.auditEvents.find((event) => {
          const metadata = isRecord(event.metadata) ? event.metadata : {};

          return (
            event.action === 'channel_workflow.agent_evaluation_collected' &&
            event.targetId === run.id &&
            metadata.actorId === actor.id &&
            metadata.agentRunId === agentRun.id &&
            metadata.workflowRunId === run.id
          );
        });

        if (existingEvaluationAuditEvent) {
          const metadata = isRecord(existingEvaluationAuditEvent.metadata) ? existingEvaluationAuditEvent.metadata : {};
          const normalizedExistingEvaluationValue = (value: unknown) =>
            typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
          const normalizedRequestedEvaluationValue = (value: string | undefined) =>
            value && value.length > 0 ? value : undefined;
          const hasConflictingEvaluation =
            normalizedExistingEvaluationValue(metadata.rating) !== normalizedRequestedEvaluationValue(rating) ||
            normalizedExistingEvaluationValue(metadata.critique) !== normalizedRequestedEvaluationValue(critique) ||
            normalizedExistingEvaluationValue(metadata.recommendation) !==
              normalizedRequestedEvaluationValue(recommendation) ||
            normalizedExistingEvaluationValue(metadata.improvementSuggestion) !==
              normalizedRequestedEvaluationValue(improvementSuggestion);

          if (hasConflictingEvaluation) {
            return jsonResponse(
              {
                error: `Workflow Agent evaluation for run ${run.id} and Agent run ${agentRun.id} was already recorded.`,
              },
              409,
            );
          }

          const externalReceiptIds = Array.isArray(metadata.externalReceiptIds)
            ? metadata.externalReceiptIds.filter((value): value is string => typeof value === 'string')
            : [];
          const externalReceipts = snapshot.workflowOutboxItems.filter((item) => {
            const payload = isRecord(item.payload) ? item.payload : {};

            return externalReceiptIds.length > 0
              ? externalReceiptIds.includes(item.id)
              : item.kind === 'external_action' &&
                  item.sourceType === 'ChannelWorkflowRun' &&
                  item.sourceId === run.id &&
                  item.targetSystem === 'agent-management' &&
                  payload.agentRunId === agentRun.id;
          });

          return jsonResponse({
            auditEvent: existingEvaluationAuditEvent,
            externalReceipts,
            idempotentReplay: true,
            snapshot,
            workflowRun: run,
          });
        }

        const eventTime = now();
        const externalReceipts: WorkflowOutboxItem[] =
          rating || critique || recommendation || improvementSuggestion
            ? [
                {
                  id: `workflow-agent-management-proposal-${compactResourceBatchId(run.id)}-${compactResourceBatchId(agentRun.id)}-${compactResourceBatchId(eventTime)}`,
                  attempts: 0,
                  createdAt: eventTime,
                  idempotencyKey: `channel-workflow-agent-management-proposal:${workspaceId}:${run.id}:${agentRun.id}:${actor.id}`,
                  kind: 'external_action',
                  maxAttempts: 3,
                  payload: {
                    agentRunId: agentRun.id,
                    channelId,
                    critique,
                    improvementSuggestion,
                    proposalTarget: 'agent_management',
                    rating,
                    recommendation,
                    sourceRefs,
                    workflowDraftId: draft.id,
                    workflowRunId: run.id,
                  },
                  sourceId: run.id,
                  sourceType: 'ChannelWorkflowRun',
                  status: 'queued',
                  summary: `Workflow Agent 评价与改进建议等待 agent-management 回执。`,
                  targetSystem: 'agent-management',
                  updatedAt: eventTime,
                },
              ]
            : [];
        const auditEvent: AuditEvent = {
          id: `audit-channel-workflow-agent-evaluation-${run.id}-${agentRun.id}-${compactResourceBatchId(eventTime)}`,
          action: 'channel_workflow.agent_evaluation_collected',
          actor: actor.name,
          createdAt: eventTime,
          metadata: {
            actorId: actor.id,
            agentRunId: agentRun.id,
            channelId,
            ...(critique ? { critique } : {}),
            ...(externalReceipts.length > 0 ? { externalReceiptIds: externalReceipts.map((receipt) => receipt.id) } : {}),
            ...(improvementSuggestion ? { improvementSuggestion } : {}),
            permissionScope: [`channel:${channelId}`],
            ...(rating ? { rating } : {}),
            ...(recommendation ? { recommendation } : {}),
            riskLevel: agentRun.riskLevel,
            sourceRefs,
            workflowDraftId: draft.id,
            workflowRunId: run.id,
            workspaceId,
          },
          summary: `${actor.name}评价 ${draft.title} 的 Agent 输出。`,
          targetId: run.id,
          targetType: 'ChannelWorkflowRun',
        };
        const evaluationStepLabels = new Set(
          (draft.stepDetails ?? [])
            .filter((step) => step.type === 'evaluation_collector')
            .map((step) => step.label),
        );
        const matchesEvaluationStep = (stepLabel: string) =>
          evaluationStepLabels.has(stepLabel) ||
          Array.from(evaluationStepLabels).some((label) => stepLabel.startsWith(`${label}：`)) ||
          (evaluationStepLabels.size === 0 && stepLabel.includes('评价'));
        const nextStepResults = run.stepResults.map((stepResult) =>
          matchesEvaluationStep(stepResult.step) && stepResult.status !== 'complete' && stepResult.status !== 'skipped'
            ? {
                completedAt: eventTime,
                status: 'complete' as const,
                step: stepResult.step,
              }
            : stepResult,
        );
        const hasOpenStep = nextStepResults.some(
          (stepResult) => stepResult.status !== 'complete' && stepResult.status !== 'skipped',
        );
        const workflowRun = {
          ...run,
          completedAt: hasOpenStep || externalReceipts.length > 0 ? undefined : eventTime,
          failureReason: undefined,
          retryAvailable: false,
          status: hasOpenStep || externalReceipts.length > 0 ? ('in_progress' as const) : ('complete' as const),
          stepResults: nextStepResults,
        };
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          auditEvents: [auditEvent, ...snapshot.auditEvents],
          channelWorkflowRuns: [
            workflowRun,
            ...snapshot.channelWorkflowRuns.filter((candidate) => candidate.id !== workflowRun.id),
          ],
          workflowOutboxItems: [
            ...externalReceipts,
            ...snapshot.workflowOutboxItems.filter(
              (candidate) => !externalReceipts.some((receipt) => receipt.id === candidate.id),
            ),
          ],
        });

        return jsonResponse({
          auditEvent,
          externalReceipts,
          snapshot: nextSnapshot,
          workflowRun,
        });
      }

      const channelWorkflowExternalReceiptMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/workflow-runs\/([^/]+)\/external-receipts\/([^/]+)$/,
      );
      if (channelWorkflowExternalReceiptMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          errorMessage?: unknown;
          externalRecordId?: unknown;
          externalUrl?: unknown;
          metadata?: unknown;
          resultSummary?: unknown;
          status?: unknown;
        }>(request);

        if (
          !body?.actorId ||
          (body.status !== 'accepted' && body.status !== 'rejected' && body.status !== 'needs_changes')
        ) {
          return jsonResponse({ error: 'actorId and a valid external receipt status are required.' }, 400);
        }

        const [workspaceId, channelId, runId, outboxItemId] = [
          channelWorkflowExternalReceiptMatch[1],
          channelWorkflowExternalReceiptMatch[2],
          decodeURIComponent(channelWorkflowExternalReceiptMatch[3]),
          decodeURIComponent(channelWorkflowExternalReceiptMatch[4]),
        ];
        const snapshot = await store.getSnapshot(workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const run = snapshot.channelWorkflowRuns.find((item) => item.id === runId && item.channelId === channelId);
        const draft = run
          ? snapshot.channelWorkflowDrafts.find((item) => item.id === run.draftId && item.channelId === channelId)
          : undefined;
        const outboxItem = snapshot.workflowOutboxItems.find((item) => item.id === outboxItemId);

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!run) {
          return jsonResponse({ error: `Workflow run ${runId} was not found.` }, 404);
        }

        if (!draft) {
          return jsonResponse({ error: `Workflow draft ${run.draftId} was not found.` }, 404);
        }

        if (!outboxItem) {
          return jsonResponse({ error: `Workflow outbox item ${outboxItemId} was not found.` }, 404);
        }

        if (
          outboxItem.kind !== 'external_action' ||
          outboxItem.sourceType !== 'ChannelWorkflowRun' ||
          outboxItem.sourceId !== run.id ||
          outboxItem.targetSystem === 'agent-management'
        ) {
          return jsonResponse(
            { error: `Workflow outbox item ${outboxItemId} is not a generic external workflow receipt.` },
            400,
          );
        }

        const sourceRefs = [`channel:${channelId}`, `channel-workflow-run:${run.id}`, `workflow-outbox:${outboxItem.id}`];
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'connector.sync_callback',
          body,
          idempotencyKey:
            request.headers.get('idempotency-key') ??
            `channel-workflow-external-receipt:${workspaceId}:${run.id}:${outboxItem.id}:${body.status}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: outboxItem.targetSystem,
            type: 'connector',
          },
          sourceRefs,
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const eventTime = now();
        const actor = resolveCommandActor({
          authorization,
          body,
          fallback: `${outboxItem.targetSystem}-service`,
          options,
          request,
        });
        const receiptStatus = body.status;
        const existingExternalReceipt = isRecord(outboxItem.payload.externalReceipt)
          ? outboxItem.payload.externalReceipt
          : undefined;
        const existingExternalReceiptStatus =
          typeof existingExternalReceipt?.status === 'string' ? existingExternalReceipt.status : undefined;

        if (existingExternalReceiptStatus === receiptStatus) {
          const existingAuditEvent = snapshot.auditEvents.find((event) => {
            const metadata = isRecord(event.metadata) ? event.metadata : {};

            return (
              event.action === 'channel_workflow.external_receipt_received' &&
              event.targetId === run.id &&
              metadata.outboxItemId === outboxItem.id &&
              metadata.receiptStatus === receiptStatus
            );
          });
          const existingAuditMetadata = existingAuditEvent && isRecord(existingAuditEvent.metadata)
            ? existingAuditEvent.metadata
            : {};
          const existingGeneratedMessageIds = isStringArray(existingAuditMetadata.generatedMessageIds)
            ? existingAuditMetadata.generatedMessageIds
            : [];
          const existingCreatedMessages = existingGeneratedMessageIds.flatMap((messageId) => {
            const message = snapshot.channelMessages.find((candidate) => candidate.id === messageId);

            return message ? [message] : [];
          });
          const reliabilityRecord = buildWorkflowReliabilityRecord({
            createdAt: eventTime,
            idempotencyKey: `workflow-external-receipt:${workspaceId}:${run.id}:${outboxItem.id}:${receiptStatus}`,
            kind: 'receipt_replay',
            sourceRefs: [`channel:${channelId}`, `channel-workflow-run:${run.id}`, `workflow-outbox:${outboxItem.id}`],
            status: 'replayed',
            updatedAt: eventTime,
            workflowDraftId: draft.id,
            workflowRunId: run.id,
            workspaceId,
          });
          const replaySnapshot = await store.putSnapshot(workspaceId, {
            ...snapshot,
            workflowReliabilityRecords: upsertWorkflowReliabilityRecord(
              snapshot.workflowReliabilityRecords,
              reliabilityRecord,
            ),
          });

          return jsonResponse({
            ...(existingAuditEvent ? { auditEvent: existingAuditEvent } : {}),
            createdMessages: existingCreatedMessages,
            idempotentReplay: true,
            outboxItem,
            reliabilityRecord,
            snapshot: replaySnapshot,
            workflowRun: run,
          });
        }

        if (existingExternalReceiptStatus && existingExternalReceiptStatus !== receiptStatus) {
          return jsonResponse(
            {
              error: `Workflow external receipt ${outboxItem.id} was already recorded as ${existingExternalReceiptStatus}.`,
            },
            409,
          );
        }

        const resultSummary = typeof body.resultSummary === 'string' ? body.resultSummary.trim() : undefined;
        const errorMessage = typeof body.errorMessage === 'string' ? body.errorMessage.trim() : undefined;
        const externalRecordId = typeof body.externalRecordId === 'string' ? body.externalRecordId.trim() : undefined;
        const externalUrl = typeof body.externalUrl === 'string' ? body.externalUrl.trim() : undefined;
        const externalMetadata =
          body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata) ? body.metadata : undefined;
        const externalReceipt = {
          ...(errorMessage ? { errorMessage } : {}),
          ...(externalMetadata ? { metadata: externalMetadata } : {}),
          ...(externalRecordId ? { externalRecordId } : {}),
          ...(externalUrl ? { externalUrl } : {}),
          receivedAt: eventTime,
          ...(resultSummary ? { resultSummary } : {}),
          status: receiptStatus,
        };
        const transitionedOutboxItem = transitionWorkflowOutboxItem(
          {
            ...outboxItem,
            payload: {
              ...outboxItem.payload,
              externalReceipt,
            },
          },
          receiptStatus === 'accepted' ? 'succeed' : receiptStatus === 'rejected' ? 'fail' : 'block',
          eventTime,
          errorMessage || resultSummary || `${outboxItem.targetSystem} receipt ${receiptStatus}`,
          receiptStatus === 'needs_changes' ? 'external_dependency' : undefined,
        );
        const payloadWorkflowStepId =
          typeof outboxItem.payload.workflowStepId === 'string' && outboxItem.payload.workflowStepId.trim().length > 0
            ? outboxItem.payload.workflowStepId.trim()
            : undefined;
        const payloadWorkflowStepLabel =
          typeof outboxItem.payload.workflowStepLabel === 'string' &&
          outboxItem.payload.workflowStepLabel.trim().length > 0
            ? outboxItem.payload.workflowStepLabel.trim()
            : undefined;
        const externalActionSteps = (draft.stepDetails ?? []).filter((step) => step.type === 'external_action_request');
        const matchedExternalActionStep =
          externalActionSteps.find((step) => step.id === payloadWorkflowStepId) ??
          externalActionSteps.find((step) => step.label === payloadWorkflowStepLabel) ??
          externalActionSteps[0];
        const externalStepLabels = new Set(
          matchedExternalActionStep ? [matchedExternalActionStep.label] : externalActionSteps.map((step) => step.label),
        );
        const matchesExternalStep = (stepLabel: string) =>
          externalStepLabels.has(stepLabel) ||
          Array.from(externalStepLabels).some((label) => stepLabel.startsWith(`${label}：`));
        const receiptFailureReason =
          errorMessage || resultSummary || `${outboxItem.targetSystem} receipt ${receiptStatus}`;
        let nextStepResults = run.stepResults.map((stepResult) => {
          if (!matchesExternalStep(stepResult.step) || stepResult.status === 'complete' || stepResult.status === 'skipped') {
            return stepResult;
          }

          if (receiptStatus === 'accepted') {
            return {
              completedAt: eventTime,
              status: 'complete' as const,
              step: stepResult.step,
            };
          }

          if (receiptStatus === 'rejected') {
            return {
              error: receiptFailureReason,
              status: 'workflow_error' as const,
              step: stepResult.step,
            };
          }

          return {
            error: receiptFailureReason,
            status: 'awaiting_user_action' as const,
            step: stepResult.step,
          };
        });
        const nextWorkflowOutboxItems = [
          transitionedOutboxItem,
          ...snapshot.workflowOutboxItems.filter((item) => item.id !== transitionedOutboxItem.id),
        ];
        const externalOperation =
          typeof outboxItem.payload.operation === 'string' && outboxItem.payload.operation.trim().length > 0
            ? outboxItem.payload.operation.trim()
            : undefined;
        const externalInputVariables = {
          ...(run.inputVariables ?? {}),
          ...(errorMessage ? { 'external.error_message': errorMessage } : {}),
          ...(externalOperation ? { 'external.operation': externalOperation } : {}),
          ...(externalRecordId ? { 'external.record_id': externalRecordId } : {}),
          'external.receipt_id': outboxItem.id,
          ...(resultSummary ? { 'external.result_summary': resultSummary } : {}),
          'external.status': receiptStatus,
          'external.target_system': outboxItem.targetSystem,
          ...(externalUrl ? { 'external.url': externalUrl } : {}),
        };
        const workflowActor: ChannelMember =
          snapshot.channelMembers.find(
            (member) =>
              member.id === run.actorId &&
              member.channelId === channelId &&
              member.invitationStatus !== 'pending' &&
              member.invitationStatus !== 'rejected',
          ) ?? {
            id: run.actorId,
            channelId,
            isAdmin: true,
            kind: 'human',
            name: actor,
            presence: 'online',
            role: 'workflow_actor',
          };
        const workflowRunWithExternalVariables = {
          ...run,
          inputVariables: externalInputVariables,
          sourceRefs: uniqueStrings([...run.sourceRefs, ...sourceRefs]),
          stepResults: nextStepResults,
        };
        const receiptSendMessageEffects =
          receiptStatus === 'accepted' && matchedExternalActionStep
            ? buildChannelWorkflowSendMessageEffects({
                actor: workflowActor,
                afterStepId: matchedExternalActionStep.id,
                channel,
                draft,
                run: workflowRunWithExternalVariables,
              })
            : [];
        const receiptMessageResults = receiptSendMessageEffects.map((effect) =>
          createBackendChannelMessage({
            actor: workflowActor,
            channel,
            content: effect.content,
            kind: 'message',
            messageId: `message-${channel.id}-${workflowActor.id}-workflow-${run.id}-${effect.stepId}`,
            now: eventTime,
            sourceRefs: effect.sourceRefs,
            workflowActions: effect.workflowActions,
          }),
        );
        const receiptContinuationStepIds = new Set(receiptSendMessageEffects.map((effect) => effect.stepId));
        const receiptContinuationStepLabels = uniqueStrings(
          (draft.stepDetails ?? [])
            .filter((step) => receiptContinuationStepIds.has(step.id))
            .flatMap((step) => {
              const matchingStepLabels = draft.steps.filter(
                (candidate) => candidate === step.label || candidate.startsWith(`${step.label}：`),
              );

              return matchingStepLabels.length > 0 ? matchingStepLabels : [step.label];
            }),
        );

        if (receiptStatus === 'accepted' && receiptContinuationStepLabels.length > 0) {
          nextStepResults = nextStepResults.map((stepResult) =>
            receiptContinuationStepLabels.includes(stepResult.step)
              ? {
                  completedAt: eventTime,
                  status: 'complete' as const,
                  step: stepResult.step,
                }
              : stepResult,
          );
        }
        const hasOpenStep = nextStepResults.some(
          (stepResult) => stepResult.status !== 'complete' && stepResult.status !== 'skipped',
        );
        const hasUnresolvedExternalReceipt = nextWorkflowOutboxItems.some(
          (item) =>
            item.kind === 'external_action' &&
            item.sourceType === 'ChannelWorkflowRun' &&
            item.sourceId === run.id &&
            item.status !== 'succeeded',
        );
        const workflowRun =
          receiptStatus === 'accepted'
            ? {
                ...workflowRunWithExternalVariables,
                completedAt: hasOpenStep || hasUnresolvedExternalReceipt ? undefined : eventTime,
                failureReason: undefined,
                retryAvailable: false,
                status: hasOpenStep || hasUnresolvedExternalReceipt ? ('in_progress' as const) : ('complete' as const),
                stepResults: nextStepResults,
              }
            : receiptStatus === 'rejected'
              ? {
                  ...workflowRunWithExternalVariables,
                  completedAt: eventTime,
                  failureReason: receiptFailureReason,
                  retryAvailable: false,
                  status: 'workflow_error' as const,
                  stepResults: nextStepResults,
                }
              : {
                  ...workflowRunWithExternalVariables,
                  completedAt: undefined,
                  failureReason: receiptFailureReason,
                  retryAvailable: false,
                  status: 'awaiting_user_action' as const,
                  stepResults: nextStepResults,
                };
        const auditEvent: AuditEvent = {
          action: 'channel_workflow.external_receipt_received',
          actor,
          createdAt: eventTime,
          id: `audit-channel-workflow-external-receipt-${compactResourceBatchId(outboxItem.id)}-${compactResourceBatchId(eventTime)}`,
          metadata: {
            actorId: body.actorId,
            channelId,
            ...(externalRecordId ? { externalRecordId } : {}),
            outboxItemId: outboxItem.id,
            receiptStatus,
            ...(receiptMessageResults.length > 0
              ? { generatedMessageIds: receiptMessageResults.map((result) => result.message.id) }
              : {}),
            sourceRefs: uniqueStrings([
              ...sourceRefs,
              ...receiptSendMessageEffects.flatMap((effect) => effect.sourceRefs),
              ...(typeof outboxItem.payload.agentRunId === 'string'
                ? [`agent-runtime-run:${outboxItem.payload.agentRunId}`]
                : []),
            ]),
            stepTypes: uniqueStrings([
              ...(matchedExternalActionStep ? [matchedExternalActionStep.type] : ['external_action_request']),
              ...(receiptSendMessageEffects.length > 0 ? ['send_message'] : []),
            ]),
            targetSystem: outboxItem.targetSystem,
            workflowDraftId: draft.id,
            workflowRunId: run.id,
            workspaceId,
          },
          summary: `${actor}回传 ${run.title} 的外部动作回执：${receiptStatus}。`,
          targetId: run.id,
          targetType: 'ChannelWorkflowRun',
        };
        const reliabilityRecord = buildWorkflowReliabilityRecord({
          createdAt: eventTime,
          idempotencyKey: `workflow-external-receipt:${workspaceId}:${run.id}:${outboxItem.id}:${receiptStatus}`,
          kind: 'receipt_replay',
          sourceRefs: uniqueStrings([
            `channel:${channelId}`,
            `channel-workflow-run:${run.id}`,
            `workflow-outbox:${outboxItem.id}`,
            ...receiptSendMessageEffects.flatMap((effect) => effect.sourceRefs),
          ]),
          status: 'recorded',
          updatedAt: eventTime,
          workflowDraftId: draft.id,
          workflowRunId: run.id,
          workspaceId,
        });
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          auditEvents: [auditEvent, ...receiptMessageResults.map((result) => result.auditEvent), ...snapshot.auditEvents],
          channelMessages: [
            ...receiptMessageResults.map((result) => result.message),
            ...snapshot.channelMessages.filter(
              (message) => !receiptMessageResults.some((result) => result.message.id === message.id),
            ),
          ],
          channelWorkflowRuns: [
            workflowRun,
            ...snapshot.channelWorkflowRuns.filter((candidate) => candidate.id !== workflowRun.id),
          ],
          workflowOutboxItems: nextWorkflowOutboxItems,
          workflowReliabilityRecords: upsertWorkflowReliabilityRecord(
            snapshot.workflowReliabilityRecords,
            reliabilityRecord,
          ),
        });

        return jsonResponse({
          auditEvent,
          createdMessages: receiptMessageResults.map((result) => result.message),
          outboxItem: transitionedOutboxItem,
          reliabilityRecord,
          snapshot: nextSnapshot,
          workflowRun,
        });
      }

      const channelWorkflowAgentManagementReceiptMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/workflow-runs\/([^/]+)\/agent-management-receipts\/([^/]+)$/,
      );
      if (channelWorkflowAgentManagementReceiptMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          errorMessage?: unknown;
          externalProposalId?: unknown;
          externalUrl?: unknown;
          metadata?: unknown;
          resultSummary?: unknown;
          status?: unknown;
        }>(request);

        if (
          !body?.actorId ||
          (body.status !== 'accepted' && body.status !== 'rejected' && body.status !== 'needs_changes')
        ) {
          return jsonResponse({ error: 'actorId and a valid agent-management receipt status are required.' }, 400);
        }

        const [workspaceId, channelId, runId, outboxItemId] = [
          channelWorkflowAgentManagementReceiptMatch[1],
          channelWorkflowAgentManagementReceiptMatch[2],
          decodeURIComponent(channelWorkflowAgentManagementReceiptMatch[3]),
          decodeURIComponent(channelWorkflowAgentManagementReceiptMatch[4]),
        ];
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'connector.sync_callback',
          body,
          idempotencyKey:
            request.headers.get('idempotency-key') ??
            `channel-workflow-agent-management-receipt:${workspaceId}:${runId}:${outboxItemId}:${body.status}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: 'agent-management',
            type: 'connector',
          },
          sourceRefs: [`channel:${channelId}`, `channel-workflow-run:${runId}`, `workflow-outbox:${outboxItemId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const snapshot = await store.getSnapshot(workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const run = snapshot.channelWorkflowRuns.find((item) => item.id === runId && item.channelId === channelId);
        const draft = run
          ? snapshot.channelWorkflowDrafts.find((item) => item.id === run.draftId && item.channelId === channelId)
          : undefined;
        const outboxItem = snapshot.workflowOutboxItems.find((item) => item.id === outboxItemId);

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!run) {
          return jsonResponse({ error: `Workflow run ${runId} was not found.` }, 404);
        }

        if (!draft) {
          return jsonResponse({ error: `Workflow draft ${run.draftId} was not found.` }, 404);
        }

        if (!outboxItem) {
          return jsonResponse({ error: `Workflow outbox item ${outboxItemId} was not found.` }, 404);
        }

        if (
          outboxItem.kind !== 'external_action' ||
          outboxItem.sourceType !== 'ChannelWorkflowRun' ||
          outboxItem.sourceId !== run.id ||
          outboxItem.targetSystem !== 'agent-management'
        ) {
          return jsonResponse(
            { error: `Workflow outbox item ${outboxItemId} is not an agent-management workflow receipt.` },
            400,
          );
        }

        const eventTime = now();
        const actor = resolveCommandActor({
          authorization,
          body,
          fallback: 'agent-management-service',
          options,
          request,
        });
        const receiptStatus = body.status;
        const existingAgentManagementReceipt = isRecord(outboxItem.payload.agentManagementReceipt)
          ? outboxItem.payload.agentManagementReceipt
          : undefined;
        const existingAgentManagementReceiptStatus =
          typeof existingAgentManagementReceipt?.status === 'string'
            ? existingAgentManagementReceipt.status
            : undefined;

        if (existingAgentManagementReceiptStatus === receiptStatus) {
          const existingAuditEvent = snapshot.auditEvents.find((event) => {
            const metadata = isRecord(event.metadata) ? event.metadata : {};

            return (
              event.action === 'channel_workflow.agent_management_receipt_received' &&
              event.targetId === run.id &&
              metadata.outboxItemId === outboxItem.id &&
              metadata.receiptStatus === receiptStatus
            );
          });
          const existingAuditMetadata = existingAuditEvent && isRecord(existingAuditEvent.metadata)
            ? existingAuditEvent.metadata
            : {};
          const existingGeneratedMessageIds = isStringArray(existingAuditMetadata.generatedMessageIds)
            ? existingAuditMetadata.generatedMessageIds
            : [];
          const existingCreatedMessages = existingGeneratedMessageIds.flatMap((messageId) => {
            const message = snapshot.channelMessages.find((candidate) => candidate.id === messageId);

            return message ? [message] : [];
          });

          return jsonResponse({
            ...(existingAuditEvent ? { auditEvent: existingAuditEvent } : {}),
            createdMessages: existingCreatedMessages,
            idempotentReplay: true,
            outboxItem,
            snapshot,
            workflowRun: run,
          });
        }

        if (existingAgentManagementReceiptStatus && existingAgentManagementReceiptStatus !== receiptStatus) {
          return jsonResponse(
            {
              error: `Workflow agent-management receipt ${outboxItem.id} was already recorded as ${existingAgentManagementReceiptStatus}.`,
            },
            409,
          );
        }

        const resultSummary = typeof body.resultSummary === 'string' ? body.resultSummary.trim() : undefined;
        const errorMessage = typeof body.errorMessage === 'string' ? body.errorMessage.trim() : undefined;
        const externalProposalId =
          typeof body.externalProposalId === 'string' ? body.externalProposalId.trim() : undefined;
        const externalUrl = typeof body.externalUrl === 'string' ? body.externalUrl.trim() : undefined;
        const externalMetadata =
          body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata) ? body.metadata : undefined;
        const agentManagementReceipt = {
          ...(errorMessage ? { errorMessage } : {}),
          ...(externalMetadata ? { metadata: externalMetadata } : {}),
          ...(externalProposalId ? { externalProposalId } : {}),
          ...(externalUrl ? { externalUrl } : {}),
          receivedAt: eventTime,
          ...(resultSummary ? { resultSummary } : {}),
          status: receiptStatus,
        };
        const transitionedOutboxItem = transitionWorkflowOutboxItem(
          {
            ...outboxItem,
            payload: {
              ...outboxItem.payload,
              agentManagementReceipt,
            },
          },
          receiptStatus === 'accepted' ? 'succeed' : receiptStatus === 'rejected' ? 'fail' : 'block',
          eventTime,
          errorMessage || resultSummary || `agent-management receipt ${receiptStatus}`,
          receiptStatus === 'needs_changes' ? 'external_dependency' : undefined,
        );
        const agentManagementInputVariables = {
          ...(run.inputVariables ?? {}),
          ...(errorMessage ? { 'agent_management.error_message': errorMessage } : {}),
          ...(externalProposalId ? { 'agent_management.proposal_id': externalProposalId } : {}),
          'agent_management.receipt_id': outboxItem.id,
          ...(resultSummary ? { 'agent_management.result_summary': resultSummary } : {}),
          'agent_management.status': receiptStatus,
          'agent_management.target_system': 'agent-management',
          ...(externalUrl ? { 'agent_management.url': externalUrl } : {}),
        };
        const workflowActor: ChannelMember =
          snapshot.channelMembers.find(
            (member) =>
              member.id === run.actorId &&
              member.channelId === channelId &&
              member.invitationStatus !== 'pending' &&
              member.invitationStatus !== 'rejected',
          ) ?? {
            id: run.actorId,
            channelId,
            isAdmin: true,
            kind: 'human',
            name: actor,
            presence: 'online',
            role: 'workflow_actor',
          };
        const evaluationStep = (draft.stepDetails ?? []).find((step) => step.type === 'evaluation_collector');
        const sourceRefs = uniqueStrings([
          `channel:${channelId}`,
          `channel-workflow-draft:${draft.id}`,
          `channel-workflow-run:${run.id}`,
          `workflow-outbox:${outboxItem.id}`,
          ...(typeof outboxItem.payload.agentRunId === 'string'
            ? [`agent-runtime-run:${outboxItem.payload.agentRunId}`]
            : []),
        ]);
        let nextStepResults = run.stepResults;
        const workflowRunWithAgentManagementVariables = {
          ...run,
          inputVariables: agentManagementInputVariables,
          sourceRefs: uniqueStrings([...run.sourceRefs, ...sourceRefs]),
          stepResults: nextStepResults,
        };
        const receiptSendMessageEffects =
          receiptStatus === 'accepted' && evaluationStep
            ? buildChannelWorkflowSendMessageEffects({
                actor: workflowActor,
                afterStepId: evaluationStep.id,
                channel,
                draft,
                run: workflowRunWithAgentManagementVariables,
              })
            : [];
        const receiptMessageResults = receiptSendMessageEffects.map((effect) =>
          createBackendChannelMessage({
            actor: workflowActor,
            channel,
            content: effect.content,
            kind: 'message',
            messageId: `message-${channel.id}-${workflowActor.id}-workflow-${run.id}-${effect.stepId}`,
            now: eventTime,
            sourceRefs: effect.sourceRefs,
            workflowActions: effect.workflowActions,
          }),
        );
        const receiptContinuationStepIds = new Set(receiptSendMessageEffects.map((effect) => effect.stepId));
        const receiptContinuationStepLabels = uniqueStrings(
          (draft.stepDetails ?? [])
            .filter((step) => receiptContinuationStepIds.has(step.id))
            .flatMap((step) => {
              const matchingStepLabels = draft.steps.filter(
                (candidate) => candidate === step.label || candidate.startsWith(`${step.label}：`),
              );

              return matchingStepLabels.length > 0 ? matchingStepLabels : [step.label];
            }),
        );

        if (receiptStatus === 'accepted' && receiptContinuationStepLabels.length > 0) {
          nextStepResults = nextStepResults.map((stepResult) =>
            receiptContinuationStepLabels.includes(stepResult.step)
              ? {
                  completedAt: eventTime,
                  status: 'complete' as const,
                  step: stepResult.step,
                }
              : stepResult,
          );
        }
        const auditEvent: AuditEvent = {
          action: 'channel_workflow.agent_management_receipt_received',
          actor,
          createdAt: eventTime,
          id: `audit-channel-workflow-agent-management-receipt-${compactResourceBatchId(outboxItem.id)}-${compactResourceBatchId(eventTime)}`,
          metadata: {
            actorId: body.actorId,
            channelId,
            ...(externalProposalId ? { externalProposalId } : {}),
            outboxItemId: outboxItem.id,
            receiptStatus,
            ...(receiptMessageResults.length > 0
              ? { generatedMessageIds: receiptMessageResults.map((result) => result.message.id) }
              : {}),
            sourceRefs: uniqueStrings([
              ...sourceRefs,
              ...receiptSendMessageEffects.flatMap((effect) => effect.sourceRefs),
            ]),
            stepTypes: uniqueStrings([
              ...(evaluationStep ? [evaluationStep.type] : []),
              ...(receiptSendMessageEffects.length > 0 ? ['send_message'] : []),
            ]),
            targetSystem: 'agent-management',
            workflowDraftId: draft.id,
            workflowRunId: run.id,
            workspaceId,
          },
          summary: `${actor}回传 ${run.title} 的 Agent 管理提案回执：${receiptStatus}。`,
          targetId: run.id,
          targetType: 'ChannelWorkflowRun',
        };
        const nextWorkflowOutboxItems = [
          transitionedOutboxItem,
          ...snapshot.workflowOutboxItems.filter((item) => item.id !== transitionedOutboxItem.id),
        ];
        const hasOpenStep = nextStepResults.some(
          (stepResult) => stepResult.status !== 'complete' && stepResult.status !== 'skipped',
        );
        const hasUnresolvedExternalReceipt = nextWorkflowOutboxItems.some(
          (item) =>
            item.kind === 'external_action' &&
            item.sourceType === 'ChannelWorkflowRun' &&
            item.sourceId === run.id &&
            item.status !== 'succeeded',
        );
        const receiptFailureReason =
          errorMessage || resultSummary || `agent-management receipt ${receiptStatus}`;
        const workflowRun =
          receiptStatus === 'accepted'
            ? {
                ...workflowRunWithAgentManagementVariables,
                completedAt: hasOpenStep || hasUnresolvedExternalReceipt ? undefined : eventTime,
                failureReason: undefined,
                retryAvailable: false,
                status: hasOpenStep || hasUnresolvedExternalReceipt ? ('in_progress' as const) : ('complete' as const),
                stepResults: nextStepResults,
              }
            : receiptStatus === 'rejected'
              ? {
                  ...workflowRunWithAgentManagementVariables,
                  completedAt: eventTime,
                  failureReason: receiptFailureReason,
                  retryAvailable: false,
                  status: 'workflow_error' as const,
                  stepResults: nextStepResults,
                }
              : {
                  ...workflowRunWithAgentManagementVariables,
                  completedAt: undefined,
                  failureReason: receiptFailureReason,
                  retryAvailable: false,
                  status: 'awaiting_user_action' as const,
                  stepResults: nextStepResults,
                };
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          auditEvents: [auditEvent, ...receiptMessageResults.map((result) => result.auditEvent), ...snapshot.auditEvents],
          channelMessages: [
            ...receiptMessageResults.map((result) => result.message),
            ...snapshot.channelMessages.filter(
              (message) => !receiptMessageResults.some((result) => result.message.id === message.id),
            ),
          ],
          channelWorkflowRuns: [
            workflowRun,
            ...snapshot.channelWorkflowRuns.filter((candidate) => candidate.id !== workflowRun.id),
          ],
          workflowOutboxItems: nextWorkflowOutboxItems,
        });

        return jsonResponse({
          auditEvent,
          createdMessages: receiptMessageResults.map((result) => result.message),
          outboxItem: transitionedOutboxItem,
          snapshot: nextSnapshot,
          workflowRun,
        });
      }

      const channelWorkflowFormResponseMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/workflow-runs\/([^/]+)\/form-responses$/,
      );
      if (channelWorkflowFormResponseMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          answers?: Array<{ questionId?: string; value?: string }>;
          stepId?: string;
        }>(request);

        if (!body?.actorId || !Array.isArray(body.answers)) {
          return jsonResponse({ error: 'actorId and answers are required.' }, 400);
        }

        const [workspaceId, channelId, runId] = [
          channelWorkflowFormResponseMatch[1],
          channelWorkflowFormResponseMatch[2],
          decodeURIComponent(channelWorkflowFormResponseMatch[3]),
        ];
        const snapshot = await store.getSnapshot(workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const run = snapshot.channelWorkflowRuns.find((item) => item.id === runId && item.channelId === channelId);
        const draft = run
          ? snapshot.channelWorkflowDrafts.find((item) => item.id === run.draftId && item.channelId === channelId)
          : undefined;
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!run) {
          return jsonResponse({ error: `Workflow run ${runId} was not found.` }, 404);
        }

        if (!draft) {
          return jsonResponse({ error: `Workflow draft ${run.draftId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const formSteps = (draft.stepDetails ?? []).filter((step) => step.type === 'collect_form');
        const formStep = formSteps.find((step) => step.id === body.stepId) ?? formSteps[0];
        const executionDecision = buildChannelWorkflowExecutionDecision({
          actor,
          channelMembers: snapshot.channelMembers,
          draft,
          stepIds: formStep ? [formStep.id] : [],
        });

        if (!executionDecision.allowed) {
          return workflowExecutionForbiddenResponse(executionDecision);
        }

        const sourceRefs = [`channel:${channelId}`, `channel-workflow-draft:${draft.id}`, `channel-workflow-run:${run.id}`];
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey:
            request.headers.get('idempotency-key') ??
            `channel-workflow-form-response:${workspaceId}:${channelId}:${runId}:${body.stepId ?? 'form'}:${body.actorId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs,
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const eventTime = now();
          const messageId = `message-${channel.id}-${actor.id}-workflow-form-${run.id}-${body.stepId ?? 'form'}`;
          const result = submitChannelWorkflowFormResponse({
            actor,
            answers: body.answers.map((answer) => ({
              questionId: typeof answer.questionId === 'string' ? answer.questionId : '',
              value: typeof answer.value === 'string' ? answer.value : '',
            })),
            draft,
            generatedMessageId: messageId,
            now: eventTime,
            run,
            stepId: body.stepId,
          });
          const sendMessageEffects = buildChannelWorkflowSendMessageEffects({
            actor,
            afterStepId: result.formResponse.stepId,
            channel,
            draft,
            formResponse: result.formResponse,
            run: result.run,
          });
          const continuationExecutionDecision = buildChannelWorkflowExecutionDecision({
            actor,
            channelMembers: snapshot.channelMembers,
            draft,
            stepIds: uniqueStrings([result.formResponse.stepId, ...sendMessageEffects.map((effect) => effect.stepId)]),
          });

          if (!continuationExecutionDecision.allowed) {
            return workflowExecutionForbiddenResponse(continuationExecutionDecision);
          }

          const messageResult = createBackendChannelMessage({
            actor,
            channel,
            content: buildChannelWorkflowFormResponseMessageContent(result.formResponse),
            kind: 'message',
            messageId,
            now: eventTime,
            sourceRefs: result.formResponse.sourceRefs,
          });
          const sendMessageResults = sendMessageEffects.map((effect) =>
            createBackendChannelMessage({
              actor,
              channel,
              content: effect.content,
              kind: 'message',
              messageId: `message-${channel.id}-${actor.id}-workflow-${result.run.id}-${effect.stepId}`,
              now: eventTime,
              sourceRefs: effect.sourceRefs,
              workflowActions: effect.workflowActions,
            }),
          );
          const createdMessageResults = [messageResult, ...sendMessageResults];
          const createdMessages = createdMessageResults.map((item) => item.message);
          const formSubmittedAuditEvent =
            sendMessageEffects.length > 0
              ? {
                  ...result.auditEvent,
                  metadata: {
                    ...result.auditEvent.metadata,
                    generatedMessageIds: createdMessages.map((createdMessage) => createdMessage.id),
                    sourceRefs: uniqueStrings([
                      ...(isStringArray(result.auditEvent.metadata?.sourceRefs)
                        ? result.auditEvent.metadata.sourceRefs
                        : []),
                      ...sendMessageEffects.flatMap((effect) => effect.sourceRefs),
                    ]),
                    stepTypes: uniqueStrings([
                      ...(isStringArray(result.auditEvent.metadata?.stepTypes)
                        ? result.auditEvent.metadata.stepTypes
                        : []),
                      'collect_form',
                      'send_message',
                    ]),
                  },
                }
              : result.auditEvent;
          const nextSnapshot = await store.putSnapshot(workspaceId, {
            ...snapshot,
            auditEvents: [
              formSubmittedAuditEvent,
              ...createdMessageResults.map((item) => item.auditEvent),
              ...snapshot.auditEvents,
            ],
            channelMessages: [
              ...createdMessages,
              ...snapshot.channelMessages.filter(
                (message) => !createdMessages.some((createdMessage) => createdMessage.id === message.id),
              ),
            ],
            channelWorkflowRuns: [
              result.run,
              ...snapshot.channelWorkflowRuns.filter((candidate) => candidate.id !== result.run.id),
            ],
          });

          return jsonResponse({
            auditEvent: formSubmittedAuditEvent,
            createdMessages,
            formResponse: result.formResponse,
            run: result.run,
            snapshot: nextSnapshot,
          });
        } catch (error) {
          return jsonResponse({ error: error instanceof Error ? error.message : 'Workflow form response failed.' }, 400);
        }
      }

      const channelWorkflowRunRetryMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/workflow-runs\/([^/]+)\/retry$/,
      );
      if (channelWorkflowRunRetryMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
        }>(request);

        if (!body?.actorId) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        const [workspaceId, channelId, runId] = [
          channelWorkflowRunRetryMatch[1],
          channelWorkflowRunRetryMatch[2],
          decodeURIComponent(channelWorkflowRunRetryMatch[3]),
        ];
        const snapshot = await store.getSnapshot(workspaceId);
        const run = snapshot.channelWorkflowRuns.find((item) => item.id === runId && item.channelId === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );

        if (!run) {
          return jsonResponse({ error: `Workflow run ${runId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        if (run.status !== 'workflow_error' || !run.retryAvailable) {
          return jsonResponse({ error: 'Only retryable workflow errors can be retried.' }, 400);
        }

        const idempotencyKey =
          request.headers.get('idempotency-key') ??
          `channel-workflow-run-retry:${workspaceId}:${channelId}:${runId}:${body.actorId}:${run.retryCount}`;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: run.sourceRefs,
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const eventTime = now();
        const { auditEvent, run: retriedRun } = retryChannelWorkflowRun({
          actor,
          now: eventTime,
          run,
        });
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
          channelWorkflowRuns: [
            retriedRun,
            ...snapshot.channelWorkflowRuns.filter((candidate) => candidate.id !== retriedRun.id),
          ],
        });

        return jsonResponse({
          auditEvent,
          run: retriedRun,
          snapshot: nextSnapshot,
        });
      }

      const channelThreadCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/threads$/,
      );
      if (channelThreadCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          rootMessageId?: string;
        }>(request);

        if (!body?.actorId || !body.rootMessageId) {
          return jsonResponse({ error: 'actorId and rootMessageId are required.' }, 400);
        }

        const [workspaceId, channelId] = [channelThreadCreateMatch[1], channelThreadCreateMatch[2]];
        const snapshot = await loadChannelCollaborationMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const rootMessage = snapshot.channelMessages.find(
          (message) => message.id === body.rootMessageId && message.channelId === channelId,
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!rootMessage) {
          return jsonResponse({ error: `Root message ${body.rootMessageId} was not found in channel ${channelId}.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const idempotencyKey =
          request.headers.get('idempotency-key') ?? `channel-thread:${channelId}:${body.rootMessageId}`;
        const authorization = await authorizeEnterpriseRequestAction({
          // P1 maps thread creation to channel.write until a finer thread.create action is wired.
          action: 'channel.write',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-message:${body.rootMessageId}`, `channel-member:${body.actorId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const thread = buildChannelThread({
            actorId: actor.id,
            now: now(),
            rootMessage,
          });
          const existingThread = snapshot.channelThreads.find((item) => item.id === thread.id);
          const auditEvent = {
            id: `audit-${thread.id}`,
            action: 'channel.thread_created',
            actor: actor.name,
            targetId: thread.id,
            targetType: 'ChannelThread',
            summary: `${actor.name} 从 ${channel.name} 的消息创建线程「${thread.title}」`,
            createdAt: thread.createdAt,
          } as unknown as AuditEvent;
          const persistence = await persistChannelThreadResources({
            auditEvent,
            idempotencyKey,
            repository: resourceRepository,
            thread: existingThread ?? thread,
            workspaceId,
          });
          const responseThread = existingThread ?? thread;

          return jsonResponse({
            auditEvent,
            idempotentReplay: persistence.idempotentReplay,
            receipt: persistence.receipt,
            thread: responseThread,
            snapshot: {
              ...snapshot,
              auditEvents: persistence.idempotentReplay
                ? snapshot.auditEvents
                : pushAuditEvent(snapshot.auditEvents, auditEvent),
              channelThreads: [
                responseThread,
                ...snapshot.channelThreads.filter((item) => item.id !== responseThread.id),
              ],
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel thread creation failed.' }, 400);
        }
      }

      const channelThreadFollowMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/threads\/([^/]+)\/follow$/,
      );
      if (channelThreadFollowMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
        }>(request);

        if (!body?.actorId) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        const [workspaceId, channelId, threadId] = [
          channelThreadFollowMatch[1],
          channelThreadFollowMatch[2],
          channelThreadFollowMatch[3],
        ];
        const snapshot = await loadChannelCollaborationMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const thread = snapshot.channelThreads.find(
          (candidate) => candidate.id === threadId && candidate.channelId === channelId,
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        if (!thread) {
          return jsonResponse({ error: `Channel thread ${threadId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey: request.headers.get('idempotency-key') ?? `channel-thread-follow:${threadId}:${body.actorId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-thread:${threadId}`, `channel-member:${body.actorId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const eventTime = now();
          const result = toggleChannelThreadFollow(thread, actor.id, eventTime);
          const auditEvent = withAuditSourceRefs(
            {
              id: `audit-channel-thread-${result.status}-${thread.id}-${compactResourceBatchId(eventTime)}`,
              action:
                result.status === 'followed' ? 'channel.thread_followed' : 'channel.thread_unfollowed',
              actor: actor.name,
              targetId: thread.id,
              targetType: 'ChannelThread',
              summary:
                result.status === 'followed'
                  ? `${actor.name} 关注了 ${channel.name} 的线程「${thread.title ?? thread.id}」`
                  : `${actor.name} 取消关注 ${channel.name} 的线程「${thread.title ?? thread.id}」`,
              createdAt: eventTime,
            },
            [`channel:${channelId}`, `channel-thread:${thread.id}`, `channel-member:${actor.id}`],
          );
          const receipt = await persistChannelThreadStateResources({
            auditEvent,
            batchAction: 'follow',
            operation: '切换频道线程关注',
            repository: resourceRepository,
            thread: result.thread,
            workspaceId,
          });

          return jsonResponse({
            auditEvent,
            receipt,
            thread: result.thread,
            snapshot: {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
              channelThreads: [
                result.thread,
                ...snapshot.channelThreads.filter((candidate) => candidate.id !== result.thread.id),
              ],
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel thread follow failed.' }, 400);
        }
      }

      const channelThreadReadMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/threads\/([^/]+)\/read$/,
      );
      if (channelThreadReadMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
        }>(request);

        if (!body?.actorId) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        const [workspaceId, channelId, threadId] = [
          channelThreadReadMatch[1],
          channelThreadReadMatch[2],
          channelThreadReadMatch[3],
        ];
        const snapshot = await loadChannelCollaborationMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const thread = snapshot.channelThreads.find(
          (candidate) => candidate.id === threadId && candidate.channelId === channelId,
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        if (!thread) {
          return jsonResponse({ error: `Channel thread ${threadId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.read',
          body,
          idempotencyKey: request.headers.get('idempotency-key') ?? `channel-thread-read:${threadId}:${body.actorId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-thread:${threadId}`, `channel-member:${body.actorId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const eventTime = now();
          const readThread = markChannelThreadRead(thread, actor.id, eventTime);
          const auditEvent = withAuditSourceRefs(
            {
              id: `audit-channel-thread-read-${thread.id}-${compactResourceBatchId(eventTime)}`,
              action: 'channel.thread_read',
              actor: actor.name,
              targetId: thread.id,
              targetType: 'ChannelThread',
              summary: `${actor.name} 已读 ${channel.name} 的线程「${thread.title ?? thread.id}」`,
              createdAt: eventTime,
            },
            [`channel:${channelId}`, `channel-thread:${thread.id}`, `channel-member:${actor.id}`],
          );
          const receipt = await persistChannelThreadStateResources({
            auditEvent,
            batchAction: 'read',
            operation: '标记频道线程已读',
            repository: resourceRepository,
            thread: readThread,
            workspaceId,
          });
          // Phase 4 实时读回执：线程已读后扇出，其他设备/成员即时看到已读态。
          options.realtimePublish?.({
            type: 'read-receipt',
            workspaceId,
            channelId,
            payload: { threadId: readThread.id, channelId, userId: actor.id, readAt: eventTime },
            emittedAt: eventTime,
          });

          return jsonResponse({
            auditEvent,
            receipt,
            thread: readThread,
            snapshot: {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
              channelThreads: [
                readThread,
                ...snapshot.channelThreads.filter((candidate) => candidate.id !== readThread.id),
              ],
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel thread read failed.' }, 400);
        }
      }

      const channelNotificationPreferenceMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/notification-preference$/,
      );
      if (channelNotificationPreferenceMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          notificationKeywords?: unknown;
          notificationLevel?: unknown;
        }>(request);

        if (!body?.actorId) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        if (
          typeof body.notificationLevel !== 'string' ||
          !allowedChannelNotificationLevels.has(body.notificationLevel as ChannelNotificationLevel)
        ) {
          return jsonResponse({ error: 'notificationLevel must be all, mentions, digest, or mute.' }, 400);
        }

        if (
          body.notificationKeywords !== undefined &&
          (!Array.isArray(body.notificationKeywords) ||
            !body.notificationKeywords.every((keyword) => typeof keyword === 'string'))
        ) {
          return jsonResponse({ error: 'notificationKeywords must be an array of strings.' }, 400);
        }

        const [workspaceId, channelId] = [channelNotificationPreferenceMatch[1], channelNotificationPreferenceMatch[2]];
        const notificationLevel = body.notificationLevel as ChannelNotificationLevel;
        const requestedNotificationKeywords =
          body.notificationKeywords === undefined
            ? undefined
            : normalizeChannelNotificationKeywords(body.notificationKeywords);
        const snapshot = await loadChannelCollaborationMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const sourceRefs = [`channel:${channelId}`, `channel-member:${actor.id}`];
        const previousPreference = snapshot.userChannelPreferences[channelId] ?? createDefaultChannelPreference(channelId);
        const notificationKeywords = requestedNotificationKeywords ?? previousPreference.notificationKeywords ?? [];
        const idempotencyKey =
          request.headers.get('idempotency-key') ??
          `channel-notification-preference:${workspaceId}:${channelId}:${actor.id}:${notificationLevel}:${compactResourceBatchId(
            notificationKeywords.join('|') || 'no-keywords',
          )}`;
        const existingAuditEvent = snapshot.auditEvents.find(
          (event) =>
            event.action === 'channel.notification_preference_updated' &&
            event.metadata?.idempotencyKey === idempotencyKey,
        );

        if (existingAuditEvent) {
          return jsonResponse({
            auditEvent: existingAuditEvent,
            idempotentReplay: true,
            preference: snapshot.userChannelPreferences[channelId] ?? createDefaultChannelPreference(channelId),
            snapshot,
          });
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.read',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs,
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const eventTime = now();
        const preference = {
          ...previousPreference,
          channelId,
          notificationKeywords,
          notificationLevel,
        };
        const auditEvent = withAuditSourceRefs(
          {
            id: `audit-channel-notification-preference-${channelId}-${compactResourceBatchId(eventTime)}`,
            action: 'channel.notification_preference_updated',
            actor: actor.name,
            createdAt: eventTime,
            metadata: {
              actorId: actor.id,
              idempotencyKey,
              notificationKeywords,
              notificationLevel,
              preference,
              previousNotificationKeywords: previousPreference.notificationKeywords ?? [],
              previousNotificationLevel: previousPreference.notificationLevel ?? 'all',
              sourceRefs,
            },
            summary: `${actor.name} 将 ${channel.name} 的频道通知设置为 ${notificationLevel}。`,
            targetId: channelId,
            targetType: 'UserChannelPreference',
          },
          sourceRefs,
        );
        const nextSnapshot = await store.putSnapshot(workspaceId, {
          ...snapshot,
          auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
          userChannelPreferences: {
            ...snapshot.userChannelPreferences,
            [channelId]: preference,
          },
        });

        return jsonResponse({
          auditEvent,
          preference,
          snapshot: nextSnapshot,
        });
      }

      const channelDiscussionCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/discussions$/,
      );
      if (channelDiscussionCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          participantIds?: string[];
          sensitivity?: unknown;
          sourceRefs?: string[];
          title?: string;
          topic?: string;
        }>(request);

        if (!body?.actorId || !body.title?.trim() || !body.topic?.trim() || !Array.isArray(body.sourceRefs)) {
          return jsonResponse({ error: 'actorId, title, topic, and sourceRefs are required.' }, 400);
        }

        if (!isNonEmptyStringArray(body.sourceRefs)) {
          return jsonResponse({ error: 'sourceRefs must contain only non-empty strings.' }, 400);
        }

        if (body.sensitivity !== undefined && !isChannelDiscussionSensitivity(body.sensitivity)) {
          return jsonResponse({ error: 'A valid discussion sensitivity is required.' }, 400);
        }

        if (body.participantIds !== undefined && !Array.isArray(body.participantIds)) {
          return jsonResponse({ error: 'participantIds must be an array.' }, 400);
        }

        if (body.participantIds !== undefined && !isNonEmptyStringArray(body.participantIds)) {
          return jsonResponse({ error: 'participantIds must contain only non-empty strings.' }, 400);
        }

        const [workspaceId, channelId] = [channelDiscussionCreateMatch[1], channelDiscussionCreateMatch[2]];
        const snapshot = await loadChannelCollaborationMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const idempotencyKey =
          request.headers.get('idempotency-key') ?? `channel-discussion:${channelId}:${body.sourceRefs.join('|') || 'manual'}`;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-member:${body.actorId}`, ...body.sourceRefs],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const discussion = buildChannelDiscussion({
            actorId: actor.id,
            channelId,
            now: now(),
            participantIds: body.participantIds,
            sensitivity: body.sensitivity,
            sourceRefs: body.sourceRefs.filter((sourceRef): sourceRef is string => typeof sourceRef === 'string'),
            title: body.title.trim(),
            topic: body.topic.trim(),
          });
          const existingDiscussion = snapshot.channelDiscussions.find((item) => item.id === discussion.id);
          const auditEvent = {
            id: `audit-${discussion.id}`,
            action: 'channel.discussion_created',
            actor: actor.name,
            targetId: discussion.id,
            targetType: 'ChannelDiscussion',
            summary: `${actor.name} 在 ${channel.name} 创建讨论「${discussion.title}」`,
            createdAt: discussion.createdAt,
          } as unknown as AuditEvent;
          const persistence = await persistChannelDiscussionResources({
            auditEvent,
            discussion: existingDiscussion ?? discussion,
            idempotencyKey,
            repository: resourceRepository,
            workspaceId,
          });
          const responseDiscussion = existingDiscussion ?? discussion;

          return jsonResponse({
            auditEvent,
            discussion: responseDiscussion,
            idempotentReplay: persistence.idempotentReplay,
            receipt: persistence.receipt,
            snapshot: {
              ...snapshot,
              auditEvents: persistence.idempotentReplay
                ? snapshot.auditEvents
                : pushAuditEvent(snapshot.auditEvents, auditEvent),
              channelDiscussions: [
                responseDiscussion,
                ...snapshot.channelDiscussions.filter((item) => item.id !== responseDiscussion.id),
              ],
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel discussion creation failed.' }, 400);
        }
      }

      const channelPinCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/pins$/,
      );
      if (channelPinCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          kind?: unknown;
          label?: string;
          sourceRef?: string;
        }>(request);

        if (!body?.actorId || !body.sourceRef?.trim() || !body.label?.trim() || !isChannelPinnedItemKind(body.kind)) {
          return jsonResponse({ error: 'actorId, sourceRef, label, and a valid kind are required.' }, 400);
        }

        const [workspaceId, channelId] = [channelPinCreateMatch[1], channelPinCreateMatch[2]];
        const snapshot = await loadChannelCollaborationMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const sourceRef = body.sourceRef.trim();
        const idempotencyKey = request.headers.get('idempotency-key') ?? `channel-pin:${channelId}:${sourceRef}`;
        const authorization = await authorizeEnterpriseRequestAnyAction({
          actions: ['channel.write', 'channel.manage'],
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-member:${body.actorId}`, sourceRef],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const pinnedItem = buildChannelPinnedItem({
            channelId,
            kind: body.kind,
            label: body.label.trim(),
            pinnedAt: now(),
            pinnedBy: actor.id,
            sourceRef,
          });
          const auditEvent = {
            id: `audit-${pinnedItem.id}`,
            action: 'channel.item_pinned',
            actor: actor.name,
            targetId: pinnedItem.id,
            targetType: 'ChannelPinnedItem',
            summary: `${actor.name} 在 ${channel.name} 置顶「${pinnedItem.label}」`,
            createdAt: pinnedItem.pinnedAt,
          } as unknown as AuditEvent;
          const persistence = await persistChannelPinnedItemResources({
            auditEvent,
            idempotencyKey,
            pinnedItem,
            repository: resourceRepository,
            workspaceId,
          });
          const replayPinnedItemId = persistence.idempotentReplay
            ? persistence.receipt.steps.find(
                (step) => step.tableName === 'channel_pinned_items' && step.status === 'succeeded',
              )?.resourceId
            : undefined;
          const responsePinnedItem = replayPinnedItemId
            ? await resourceRepository.get(workspaceId, 'channel_pinned_items', replayPinnedItemId)
            : pinnedItem;
          const resolvedPinnedItem =
            responsePinnedItem ??
            snapshot.channelPinnedItems.find((item) => item.channelId === channelId && item.sourceRef === sourceRef) ??
            pinnedItem;

          return jsonResponse({
            auditEvent,
            idempotentReplay: persistence.idempotentReplay,
            pinnedItem: resolvedPinnedItem,
            receipt: persistence.receipt,
            snapshot: {
              ...snapshot,
              auditEvents: persistence.idempotentReplay
                ? snapshot.auditEvents
                : pushAuditEvent(snapshot.auditEvents, auditEvent),
              channelPinnedItems: upsertChannelPinnedItem(snapshot.channelPinnedItems, resolvedPinnedItem),
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel pin creation failed.' }, 400);
        }
      }

      const channelListItemFromMessageCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/lists\/([^/]+)\/items\/from-message$/,
      );
      if (channelListItemFromMessageCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          messageId?: string;
        }>(request);

        if (!body?.actorId || !body.messageId) {
          return jsonResponse({ error: 'actorId and messageId are required.' }, 400);
        }

        const [workspaceId, channelId, listId] = [
          channelListItemFromMessageCreateMatch[1],
          channelListItemFromMessageCreateMatch[2],
          channelListItemFromMessageCreateMatch[3],
        ];
        const snapshot = await loadChannelWorkArtifactMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const list = snapshot.channelLists.find(
          (item) => item.id === listId && item.channelId === channelId && item.status === 'active',
        );
        const message = snapshot.channelMessages.find(
          (item) => item.id === body.messageId && item.channelId === channelId,
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!list) {
          return jsonResponse({ error: `Channel list ${listId} was not found in channel ${channelId}.` }, 404);
        }

        if (!message) {
          return jsonResponse({ error: `Message ${body.messageId} was not found in channel ${channelId}.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const idempotencyKey =
          request.headers.get('idempotency-key') ?? `channel-list-item:${channelId}:${listId}:${body.messageId}`;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [
            `channel:${channelId}`,
            `channel-member:${body.actorId}`,
            `list:${listId}`,
            `channel-message:${body.messageId}`,
          ],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const linkedSignalIds = snapshot.signals
            .filter((signal) => signal.sourceRef.type === 'channel_message' && signal.sourceRef.id === message.id)
            .map((signal) => signal.id);
          const linkedIdeaIds = Array.from(
            new Set(list.sourceRefs.filter((ref) => ref.startsWith('idea:')).map((ref) => ref.slice('idea:'.length))),
          );
          const result = createChannelListItemFromMessage({
            actorId: actor.id,
            actorName: actor.name,
            existingItems: snapshot.channelListItems,
            linkedIdeaIds,
            linkedSignalIds,
            list,
            message,
            now: now(),
          });
          const persistence = await persistChannelListItemCreationResources({
            idempotencyKey,
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const responseItem = result.item;
          const nextItems = [
            responseItem,
            ...snapshot.channelListItems.filter((item) => item.id !== responseItem.id),
          ] as ChannelListItem[];
          const idempotentReplay = Boolean(persistence.idempotentReplay || !result.created);

          return jsonResponse({
            auditEvent: result.auditEvent,
            idempotentReplay,
            item: responseItem,
            receipt: persistence.receipt,
            snapshot: {
              ...snapshot,
              auditEvents:
                idempotentReplay || !result.auditEvent
                  ? snapshot.auditEvents
                  : pushAuditEvent(snapshot.auditEvents, result.auditEvent),
              channelListItems: nextItems,
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel list item creation failed.' }, 400);
        }
      }

      const channelListItemUpdateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/lists\/([^/]+)\/items\/([^/]+)$/,
      );
      if (channelListItemUpdateMatch && request.method === 'PATCH') {
        const body = await readJsonBody<{
          actorId?: string;
          fieldValues?: unknown;
          status?: unknown;
          title?: unknown;
        }>(request);

        if (!body?.actorId) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        if (body.status !== undefined && !isChannelListItemStatus(body.status)) {
          return jsonResponse({ error: 'A valid list item status is required.' }, 400);
        }

        const [workspaceId, channelId, listId, itemId] = [
          channelListItemUpdateMatch[1],
          channelListItemUpdateMatch[2],
          channelListItemUpdateMatch[3],
          decodeURIComponent(channelListItemUpdateMatch[4]),
        ];
        const snapshot = await loadChannelWorkArtifactMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const list = snapshot.channelLists.find(
          (item) => item.id === listId && item.channelId === channelId && item.status === 'active',
        );
        const listItem = snapshot.channelListItems.find(
          (item) => item.id === itemId && item.listId === listId && item.channelId === channelId,
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!list) {
          return jsonResponse({ error: `Channel list ${listId} was not found in channel ${channelId}.` }, 404);
        }

        if (!listItem) {
          return jsonResponse({ error: `Channel list item ${itemId} was not found in list ${listId}.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const idempotencyKey =
          request.headers.get('idempotency-key') ?? `channel-list-item-update:${channelId}:${listId}:${itemId}:${actor.id}`;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-member:${actor.id}`, `list:${listId}`, `channel-list-item:${itemId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const eventTime = now();
          const fieldValuePatch = toChannelListItemFieldValuePatch(body.fieldValues);
          const updateSourceRefs = uniqueStrings([
            ...listItem.sourceRefs,
            `channel:${channelId}`,
            `list:${listId}`,
            `channel-list-item:${itemId}`,
            `channel-list-item-update:${idempotencyKey}`,
          ]);
          const updatedItem: ChannelListItem = {
            ...listItem,
            fieldValues: {
              ...listItem.fieldValues,
              ...fieldValuePatch,
            },
            sourceRefs: updateSourceRefs,
            status: isChannelListItemStatus(body.status) ? body.status : listItem.status,
            title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : listItem.title,
            updatedAt: eventTime,
          };
          const auditEvent = withAuditSourceRefs(
            {
              id: `audit-channel-list-item-updated-${itemId}-${compactResourceBatchId(idempotencyKey)}`,
              action: 'channel_list.item_updated',
              actor: actor.name,
              createdAt: eventTime,
              metadata: {
                changedFieldIds: Object.keys(fieldValuePatch),
                listId,
                status: updatedItem.status,
              },
              summary: `${actor.name} 更新了 ${list.title} 的 List 项：${updatedItem.title}`,
              targetId: itemId,
              targetType: 'ChannelListItem',
            },
            updateSourceRefs,
          );
          const persistence = await persistChannelListItemUpdateResources({
            auditEvent,
            idempotencyKey,
            item: updatedItem,
            repository: resourceRepository,
            workspaceId,
          });
          const responseItem = persistence.idempotentReplay ? listItem : updatedItem;
          const effectiveAuditEvent =
            persistence.idempotentReplay
              ? snapshot.auditEvents.find(
                  (event) =>
                    event.action === 'channel_list.item_updated' &&
                    event.targetId === itemId &&
                    isStringArray(event.metadata?.sourceRefs) &&
                    event.metadata.sourceRefs.includes(`channel-list-item-update:${idempotencyKey}`),
                ) ?? auditEvent
              : auditEvent;
          const snapshotAfterUpdate = await store.getSnapshot(workspaceId);
          const listItemEventSnapshot = {
            ...snapshotAfterUpdate,
            auditEvents:
              persistence.idempotentReplay
                ? snapshotAfterUpdate.auditEvents
                : pushAuditEvent(snapshotAfterUpdate.auditEvents, effectiveAuditEvent),
            channelListItems: [
              responseItem,
              ...snapshotAfterUpdate.channelListItems.filter((item) => item.id !== responseItem.id),
            ],
            channelMembers: snapshot.channelMembers,
            channelMessages: snapshot.channelMessages,
            channelLists: snapshot.channelLists,
            channels: snapshot.channels,
          };
          const hasListItemUpdatedWorkflow = listItemEventSnapshot.channelWorkflowDrafts.some(
            (draft) =>
              isChannelWorkflowDraftRunnable(draft) &&
              channelWorkflowDraftCanObserveChannel(draft, channelId) &&
              draft.trigger === 'List 项更新',
          );
          const workflowEvent = hasListItemUpdatedWorkflow
            ? await runChannelWorkflowEventTriggers({
                actorId: actor.id,
                actorName: actor.name,
                channelId,
                eventId: `list-item:${itemId}:updated:${compactResourceBatchId(idempotencyKey)}`,
                eventSourceRefs: [`channel:${channelId}`, `list:${listId}`, `channel-list-item:${itemId}`],
                inputVariables: {
                  'event.changed_field_ids': Object.keys(fieldValuePatch).join(','),
                  'event.list_id': listId,
                  'event.list_item_id': itemId,
                  'event.list_item_title': responseItem.title,
                  'event.status': responseItem.status,
                },
                now,
                snapshot: listItemEventSnapshot,
                store,
                trigger: 'List 项更新',
                workspaceId,
              })
            : undefined;
          const responseSnapshot =
            workflowEvent?.snapshot ?? {
              ...snapshot,
              auditEvents:
                persistence.idempotentReplay
                  ? snapshot.auditEvents
                  : pushAuditEvent(snapshot.auditEvents, effectiveAuditEvent),
              channelListItems: [
                responseItem,
                ...snapshot.channelListItems.filter((item) => item.id !== responseItem.id),
              ],
            };

          return jsonResponse({
            auditEvent: effectiveAuditEvent,
            idempotentReplay: persistence.idempotentReplay,
            item: responseItem,
            receipt: persistence.receipt,
            snapshot: responseSnapshot,
            ...(workflowEvent ? { workflowEvent } : {}),
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel list item update failed.' }, 400);
        }
      }

      const channelCanvasBlockFromDiscussionCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/canvases\/([^/]+)\/blocks\/from-discussion$/,
      );
      if (channelCanvasBlockFromDiscussionCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          discussionId?: string;
        }>(request);

        if (!body?.actorId || !body.discussionId) {
          return jsonResponse({ error: 'actorId and discussionId are required.' }, 400);
        }

        const [workspaceId, channelId, canvasId] = [
          channelCanvasBlockFromDiscussionCreateMatch[1],
          channelCanvasBlockFromDiscussionCreateMatch[2],
          channelCanvasBlockFromDiscussionCreateMatch[3],
        ];
        const snapshot = await loadChannelWorkArtifactMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const canvas = snapshot.channelCanvases.find(
          (item) => item.id === canvasId && item.channelId === channelId && item.status === 'active',
        );
        const discussion = snapshot.channelDiscussions.find(
          (item) => item.id === body.discussionId && item.parentChannelId === channelId,
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!canvas) {
          return jsonResponse({ error: `Channel canvas ${canvasId} was not found in channel ${channelId}.` }, 404);
        }

        if (!discussion) {
          return jsonResponse({ error: `Discussion ${body.discussionId} was not found in channel ${channelId}.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const idempotencyKey =
          request.headers.get('idempotency-key') ?? `channel-canvas-block:${channelId}:${canvasId}:${body.discussionId}`;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [
            `channel:${channelId}`,
            `channel-member:${body.actorId}`,
            `canvas:${canvasId}`,
            `discussion:${body.discussionId}`,
            ...discussion.sourceRefs,
          ],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const result = createChannelCanvasBlockFromDiscussion({
            actorId: actor.id,
            actorName: actor.name,
            canvas,
            discussion,
            existingBlocks: snapshot.channelCanvasBlocks,
            now: now(),
          });
          const persistence = await persistChannelCanvasBlockCreationResources({
            idempotencyKey,
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const responseBlock = result.block;
          const nextBlocks = [
            responseBlock,
            ...snapshot.channelCanvasBlocks.filter((block) => block.id !== responseBlock.id),
          ] as ChannelCanvasBlock[];
          const idempotentReplay = Boolean(persistence.idempotentReplay || !result.created);

          return jsonResponse({
            auditEvent: result.auditEvent,
            block: responseBlock,
            idempotentReplay,
            receipt: persistence.receipt,
            snapshot: {
              ...snapshot,
              auditEvents:
                idempotentReplay || !result.auditEvent
                  ? snapshot.auditEvents
                  : pushAuditEvent(snapshot.auditEvents, result.auditEvent),
              channelCanvasBlocks: nextBlocks,
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel canvas block creation failed.' }, 400);
        }
      }

      const channelHuddleNoteCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/huddle-notes$/,
      );
      if (channelHuddleNoteCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
        }>(request);

        if (!body?.actorId) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        const [workspaceId, channelId] = [channelHuddleNoteCreateMatch[1], channelHuddleNoteCreateMatch[2]];
        const snapshot = await loadChannelWorkArtifactMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        const idempotencyKey =
          request.headers.get('idempotency-key') ?? `channel-huddle-note:${channelId}:${body.actorId}`;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-member:${body.actorId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const eventTime = now();
          const note = buildChannelHuddleNote({
            actor,
            channelId,
            messages: snapshot.channelMessages.filter((message) => message.channelId === channelId),
            now: eventTime,
            temporalIdPart: compactResourceBatchId(`${actor.id}-${eventTime}`),
          });
          const auditEvent = withAuditSourceRefs(
            {
              id: `audit-huddle-notes-created-${note.id}`,
              action: 'huddle.notes_created',
              actor: actor.name,
              createdAt: eventTime,
              summary: `${actor.name}生成 Huddle 会议记录：${note.title}`,
              targetId: note.id,
              targetType: 'ChannelHuddleNote',
            },
            note.sourceRefs,
          );
          const receipt = await persistChannelHuddleNoteResources({
            auditEvent,
            note,
            repository: resourceRepository,
            workspaceId,
          });

          return jsonResponse({
            auditEvent,
            note,
            receipt,
            snapshot: {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
              channelHuddleNotes: [
                note,
                ...snapshot.channelHuddleNotes.filter((candidate) => candidate.id !== note.id),
              ],
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel huddle note creation failed.' }, 400);
        }
      }

      const channelHuddleListItemsCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/huddle-notes\/([^/]+)\/list-items$/,
      );
      if (channelHuddleListItemsCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
        }>(request);

        if (!body?.actorId) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        const [workspaceId, channelId, noteId] = [
          channelHuddleListItemsCreateMatch[1],
          channelHuddleListItemsCreateMatch[2],
          channelHuddleListItemsCreateMatch[3],
        ];
        const snapshot = await loadChannelWorkArtifactMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const note = snapshot.channelHuddleNotes.find(
          (candidate) => candidate.id === noteId && candidate.channelId === channelId,
        );
        const list = snapshot.channelLists.find(
          (candidate) => candidate.channelId === channelId && candidate.status === 'active',
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        if (!note) {
          return jsonResponse({ error: `Huddle note ${noteId} was not found in channel ${channelId}.` }, 404);
        }

        if (!list) {
          return jsonResponse({ error: `Active channel list was not found in channel ${channelId}.` }, 404);
        }

        const idempotencyKey =
          request.headers.get('idempotency-key') ?? `channel-huddle-list-items:${channelId}:${noteId}`;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-member:${body.actorId}`, `huddle-note:${noteId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const eventTime = now();
          const items = buildChannelListItemsFromHuddleNote({
            actor,
            existingItems: snapshot.channelListItems,
            list,
            note,
            now: eventTime,
          });
          const existingGeneratedItems = snapshot.channelListItems.filter((item) =>
            note.generatedListItemIds.includes(item.id),
          );

          if (items.length === 0) {
            return jsonResponse({
              idempotentReplay: true,
              items: existingGeneratedItems,
              note,
              snapshot,
            });
          }

          const updatedNote: ChannelHuddleNote = {
            ...note,
            generatedListItemIds: Array.from(
              new Set([...note.generatedListItemIds, ...items.map((item) => item.id)]),
            ),
            updatedAt: eventTime,
          };
          const auditEvent = withAuditSourceRefs(
            {
              id: `audit-huddle-list-items-generated-${note.id}-${compactResourceBatchId(eventTime)}`,
              action: 'huddle.list_item_generated',
              actor: actor.name,
              createdAt: eventTime,
              metadata: {
                generatedListItemIds: items.map((item) => item.id),
              },
              summary: `Huddle 会议记录已生成 ${items.length} 个 List 项：${note.title}`,
              targetId: note.id,
              targetType: 'ChannelHuddleNote',
            },
            [
              `channel:${channelId}`,
              `channel-member:${actor.id}`,
              `huddle-note:${note.id}`,
              `list:${list.id}`,
            ],
          );
          const receipt = await persistChannelHuddleListItemResources({
            auditEvent,
            items,
            note: updatedNote,
            repository: resourceRepository,
            workspaceId,
          });

          return jsonResponse({
            auditEvent,
            items,
            note: updatedNote,
            receipt,
            snapshot: {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
              channelHuddleNotes: [
                updatedNote,
                ...snapshot.channelHuddleNotes.filter((candidate) => candidate.id !== updatedNote.id),
              ],
              channelListItems: [
                ...items,
                ...snapshot.channelListItems.filter(
                  (candidate) => !items.some((item) => item.id === candidate.id),
                ),
              ],
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({
            error: error instanceof Error ? error.message : 'Channel huddle list item creation failed.',
          }, 400);
        }
      }

      const channelHuddleOpportunityDraftsCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/huddle-notes\/([^/]+)\/opportunity-drafts$/,
      );
      if (channelHuddleOpportunityDraftsCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
        }>(request);

        if (!body?.actorId) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        const [workspaceId, channelId, noteId] = [
          channelHuddleOpportunityDraftsCreateMatch[1],
          channelHuddleOpportunityDraftsCreateMatch[2],
          channelHuddleOpportunityDraftsCreateMatch[3],
        ];
        const snapshot = await loadChannelWorkArtifactMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find(
          (member) =>
            member.id === body.actorId &&
            member.channelId === channelId &&
            member.invitationStatus !== 'pending' &&
            member.invitationStatus !== 'rejected',
        );
        const note = snapshot.channelHuddleNotes.find(
          (candidate) => candidate.id === noteId && candidate.channelId === channelId,
        );

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        if (!note) {
          return jsonResponse({ error: `Huddle note ${noteId} was not found in channel ${channelId}.` }, 404);
        }

        const idempotencyKey =
          request.headers.get('idempotency-key') ?? `channel-huddle-opportunity-drafts:${channelId}:${noteId}`;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.write',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-member:${body.actorId}`, `huddle-note:${noteId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const eventTime = now();
          const opportunities = buildOpportunitiesFromHuddleNote({
            existingOpportunities: snapshot.opportunities,
            note,
            now: eventTime,
          });
          const existingGeneratedOpportunities = snapshot.opportunities.filter((opportunity) =>
            note.generatedOpportunityIds.includes(opportunity.id),
          );

          if (opportunities.length === 0) {
            return jsonResponse({
              idempotentReplay: true,
              note,
              opportunities: existingGeneratedOpportunities,
              snapshot,
            });
          }

          const updatedNote: ChannelHuddleNote = {
            ...note,
            generatedOpportunityIds: Array.from(
              new Set([...note.generatedOpportunityIds, ...opportunities.map((opportunity) => opportunity.id)]),
            ),
            updatedAt: eventTime,
          };
          const auditEvent = withAuditSourceRefs(
            {
              id: `audit-huddle-opportunity-drafts-generated-${note.id}-${compactResourceBatchId(eventTime)}`,
              action: 'huddle.opportunity_draft_created',
              actor: actor.name,
              createdAt: eventTime,
              metadata: {
                generatedOpportunityIds: opportunities.map((opportunity) => opportunity.id),
              },
              summary: `Huddle 会议记录已生成 ${opportunities.length} 个机会草稿：${note.title}`,
              targetId: note.id,
              targetType: 'ChannelHuddleNote',
            },
            [`channel:${channelId}`, `channel-member:${actor.id}`, `huddle-note:${note.id}`],
          );
          const receipt = await persistChannelHuddleOpportunityDraftResources({
            auditEvent,
            note: updatedNote,
            opportunities,
            repository: resourceRepository,
            workspaceId,
          });

          return jsonResponse({
            auditEvent,
            note: updatedNote,
            opportunities,
            receipt,
            snapshot: {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
              channelHuddleNotes: [
                updatedNote,
                ...snapshot.channelHuddleNotes.filter((candidate) => candidate.id !== updatedNote.id),
              ],
              opportunities: [
                ...opportunities,
                ...snapshot.opportunities.filter(
                  (candidate) => !opportunities.some((opportunity) => opportunity.id === candidate.id),
                ),
              ],
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({
            error: error instanceof Error ? error.message : 'Channel huddle opportunity draft creation failed.',
          }, 400);
        }
      }

      const channelInvitationCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/invitations$/,
      );
      if (channelInvitationCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          memberName?: string;
          role?: string;
        }>(request);

        if (!body?.actorId || !body.memberName) {
          return jsonResponse({ error: 'actorId and memberName are required.' }, 400);
        }

        const [workspaceId, channelId] = [channelInvitationCreateMatch[1], channelInvitationCreateMatch[2]];
        const snapshot = await loadChannelParticipantMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find((member) => member.id === body.actorId && member.channelId === channelId);

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.invite',
          body,
          idempotencyKey: `channel-invitation:${channelId}:${body.memberName}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-member:${body.actorId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const governanceDecision = evaluateGovernanceEnforcement({
          actor: resolveGovernanceActor({
            authorization,
            body,
            fallback: body.actorId,
            options,
            request,
          }),
          channelId,
          channelMembers: snapshot.channelMembers,
          operation: 'channel_member_invite',
        });

        if (!governanceDecision.allowed) {
          return governanceForbiddenApprovalResponse({
            channelId,
            governanceDecision,
            now: now(),
            requestPayload: {
              memberName: body.memberName,
              role: body.role,
            },
            repository: resourceRepository,
            requestedActionLabel: `邀请${body.memberName}加入频道`,
            snapshot,
            targetId: channelId,
            targetType: 'ChannelMember',
            workspaceId,
          });
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        try {
          const result = inviteHumanMemberToChannel({
            actorId: actor.id,
            actorName: actor.name,
            channel,
            existingMembers: snapshot.channelMembers,
            memberName: body.memberName,
            now: now(),
            role: body.role,
          });
          const receipt = await persistChannelInvitationResources({
            repository: resourceRepository,
            result,
            workspaceId,
          });

          return jsonResponse({
            auditEvent: result.auditEvent,
            member: result.member,
            message: result.message,
            receipt,
            snapshot: {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
              channelMembers: [
                result.member,
                ...snapshot.channelMembers.filter((member) => member.id !== result.member.id),
              ],
              channelMessages: [
                result.message,
                ...snapshot.channelMessages.filter((message) => message.id !== result.message.id),
              ],
              channels: snapshot.channels.map((channel) =>
                channel.id === result.channel.id ? result.channel : channel,
              ),
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel invitation failed.' }, 400);
        }
      }

      const channelAiRoleCreateMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/ai-roles$/,
      );
      if (channelAiRoleCreateMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          aiMode?: Channel['aiMode'];
          aiName?: string;
          role?: string;
        }>(request);

        if (!body?.actorId) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        const [workspaceId, channelId] = [channelAiRoleCreateMatch[1], channelAiRoleCreateMatch[2]];
        const snapshot = await loadChannelParticipantMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const actor = snapshot.channelMembers.find((member) => member.id === body.actorId && member.channelId === channelId);

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.manage',
          body,
          idempotencyKey: `channel-ai-role:${channelId}:${body.aiName ?? 'ai-role'}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-member:${body.actorId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const governanceDecision = evaluateGovernanceEnforcement({
          actor: resolveGovernanceActor({
            authorization,
            body,
            fallback: body.actorId,
            options,
            request,
          }),
          channelId,
          channelMembers: snapshot.channelMembers,
          operation: 'channel_ai_role_manage',
        });

        if (!governanceDecision.allowed) {
          return governanceForbiddenApprovalResponse({
            channelId,
            governanceDecision,
            now: now(),
            requestPayload: {
              aiMode: body.aiMode,
              aiName: body.aiName,
              role: body.role,
            },
            repository: resourceRepository,
            requestedActionLabel: `添加${body.aiName?.trim() || 'AI 角色'}到频道`,
            snapshot,
            targetId: channelId,
            targetType: 'ChannelMember',
            workspaceId,
          });
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        try {
          const result = addAiRoleToChannel({
            actorId: actor.id,
            actorName: actor.name,
            aiMode: body.aiMode,
            aiName: body.aiName,
            channel,
            existingMembers: snapshot.channelMembers,
            now: now(),
            role: body.role,
          });
          const receipt = await persistChannelAiRoleAdditionResources({
            repository: resourceRepository,
            result,
            workspaceId,
          });

          return jsonResponse({
            auditEvent: result.auditEvent,
            member: result.member,
            message: result.message,
            receipt,
            snapshot: {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
              channelMembers: [
                result.member,
                ...snapshot.channelMembers.filter((member) => member.id !== result.member.id),
              ],
              channelMessages: [
                result.message,
                ...snapshot.channelMessages.filter((message) => message.id !== result.message.id),
              ],
              channels: snapshot.channels.map((channel) =>
                channel.id === result.channel.id ? result.channel : channel,
              ),
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel AI role add failed.' }, 400);
        }
      }

      const channelInvitationDecisionMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/invitations\/([^/]+)\/decision$/,
      );
      if (channelInvitationDecisionMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          decision?: unknown;
        }>(request);

        if (!body?.actorId || !isChannelInvitationDecision(body.decision)) {
          return jsonResponse({ error: 'actorId and a valid decision are required.' }, 400);
        }

        const [workspaceId, channelId, memberId] = [
          channelInvitationDecisionMatch[1],
          channelInvitationDecisionMatch[2],
          decodeURIComponent(channelInvitationDecisionMatch[3]),
        ];
        const snapshot = await loadChannelParticipantMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const member = snapshot.channelMembers.find((item) => item.id === memberId && item.channelId === channelId);
        const actor = snapshot.channelMembers.find((item) => item.id === body.actorId && item.channelId === channelId);

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!member) {
          return jsonResponse({ error: `Channel member ${memberId} was not found.` }, 404);
        }

        const isSelfInvitationDecision =
          body.actorId === member.id && (body.decision === 'accept' || body.decision === 'reject');

        if (options.enterpriseAccess) {
          const identity = readEnterpriseRequestIdentity(request, body, {
            enterpriseRequired: true,
          });

          if (identity.actor !== body.actorId) {
            return jsonResponse({ error: 'Enterprise invitation decisions must be made by the request actor.' }, 403);
          }

          if (!isSelfInvitationDecision) {
            const authorization = await authorizeEnterpriseRequestAction({
              action: 'channel.manage',
              body,
              idempotencyKey: `channel-invitation-decision:${channelId}:${memberId}:${body.decision}`,
              now: now(),
              options,
              repository: resourceRepository,
              request,
              resource: {
                channelId,
                id: channelId,
                type: 'channel',
              },
              sourceRefs: [`channel:${channelId}`, `channel-member:${memberId}`],
              workspaceId,
            });

            if (authorization) {
              await persistEnterpriseAuthorizationAuditEvent({
                authorization,
                repository: resourceRepository,
                workspaceId: authorization.decision.workspaceId,
              });
              if (!authorization.decision.allowed) {
                return enterpriseForbiddenResponse(authorization);
              }
            }
          }
        }

        if (!actor || (actor.id !== member.id && !actor.isAdmin)) {
          return jsonResponse({ error: 'Only the invited member or a channel admin can decide an invitation.' }, 403);
        }

        try {
          const result = decideChannelMemberInvitation({
            actorId: actor.id,
            actorName: actor.name,
            channel,
            decision: body.decision,
            member,
            now: now(),
          });
          const receipt = await persistChannelInvitationDecisionResources({
            decision: body.decision,
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const snapshotAfterDecision = await store.getSnapshot(workspaceId);
          const memberJoinedEventSnapshot = {
            ...snapshotAfterDecision,
            channelMembers: [
              result.member,
              ...snapshotAfterDecision.channelMembers.filter((member) => member.id !== result.member.id),
            ],
            channelMessages: [
              result.message,
              ...snapshotAfterDecision.channelMessages.filter((message) => message.id !== result.message.id),
            ],
            channels: snapshot.channels,
          };
          const hasMemberJoinedWorkflow =
            body.decision === 'accept' &&
            memberJoinedEventSnapshot.channelWorkflowDrafts.some(
              (draft) =>
                isChannelWorkflowDraftRunnable(draft) &&
                channelWorkflowDraftCanObserveChannel(draft, channelId) &&
                draft.trigger === '成员加入频道',
            );
          const workflowEvent = hasMemberJoinedWorkflow
            ? await runChannelWorkflowEventTriggers({
                actorId: result.member.id,
                actorName: result.member.name,
                channelId,
                eventId: `member:${result.member.id}:joined`,
                eventSourceRefs: [
                  `channel:${channelId}`,
                  `channel-member:${result.member.id}`,
                  `channel-invitation:${result.member.id}`,
                ],
                inputVariables: {
                  'event.channel_id': channelId,
                  'event.member_id': result.member.id,
                  'event.member_name': result.member.name,
                  'event.member_role': result.member.role,
                },
                now,
                snapshot: memberJoinedEventSnapshot,
                store,
                trigger: '成员加入频道',
                workspaceId,
              })
            : undefined;
          const responseSnapshot =
            workflowEvent?.snapshot ?? {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
              channelMembers: [
                result.member,
                ...snapshot.channelMembers.filter((member) => member.id !== result.member.id),
              ],
              channelMessages: [
                result.message,
                ...snapshot.channelMessages.filter((message) => message.id !== result.message.id),
              ],
            };

          return jsonResponse({
            auditEvent: result.auditEvent,
            member: result.member,
            message: result.message,
            receipt,
            snapshot: responseSnapshot,
            ...(workflowEvent ? { workflowEvent } : {}),
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel invitation decision failed.' }, 400);
        }
      }

      const channelMemberDetailMutationMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/members\/([^/]+)$/,
      );
      if (channelMemberDetailMutationMatch && (request.method === 'PATCH' || request.method === 'DELETE')) {
        const body = await readJsonBody<{
          actorId?: string;
          aiMode?: Channel['aiMode'];
          role?: string;
        }>(request);

        if (!body?.actorId) {
          return jsonResponse({ error: 'actorId is required.' }, 400);
        }

        const [workspaceId, channelId, memberId] = [
          channelMemberDetailMutationMatch[1],
          channelMemberDetailMutationMatch[2],
          decodeURIComponent(channelMemberDetailMutationMatch[3]),
        ];
        const snapshot = await loadChannelParticipantMutationSnapshot(resourceRepository, store, workspaceId);
        const channel = snapshot.channels.find((item) => item.id === channelId);
        const member = snapshot.channelMembers.find((item) => item.id === memberId && item.channelId === channelId);
        const actor = snapshot.channelMembers.find((item) => item.id === body.actorId && item.channelId === channelId);

        if (!channel) {
          return jsonResponse({ error: `Channel ${channelId} was not found.` }, 404);
        }

        if (!member) {
          return jsonResponse({ error: `Channel member ${memberId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.manage',
          body,
          idempotencyKey: `channel-member-management:${request.method}:${channelId}:${memberId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-member:${memberId}`, `actor:${body.actorId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const governanceDecision = evaluateGovernanceEnforcement({
          actor: resolveGovernanceActor({
            authorization,
            body,
            fallback: body.actorId,
            options,
            request,
          }),
          channelId,
          channelMembers: snapshot.channelMembers,
          operation: member.kind === 'ai' ? 'channel_ai_role_manage' : 'channel_member_manage',
        });

        if (!governanceDecision.allowed) {
          return governanceForbiddenApprovalResponse({
            channelId,
            governanceDecision,
            now: now(),
            requestPayload: {
              memberId: member.id,
              aiMode: body.aiMode,
              method: request.method,
              role: body.role,
            },
            requestedActionLabel:
              request.method === 'PATCH'
                ? member.kind === 'ai'
                  ? `调整${member.name} AI 角色`
                  : `调整${member.name}频道角色`
                : `移出${member.name}频道`,
            repository: resourceRepository,
            snapshot,
            targetId: member.id,
            targetType: 'ChannelMember',
            workspaceId,
          });
        }

        if (!actor) {
          return jsonResponse({ error: 'Channel actor was not found.' }, 404);
        }

        try {
          if (request.method === 'PATCH') {
            if (!body.role) {
              return jsonResponse({ error: 'role is required.' }, 400);
            }

            const result =
              member.kind === 'ai'
                ? updateChannelAiRole({
                    actorId: actor.id,
                    actorName: actor.name,
                    aiMode: body.aiMode,
                    channel,
                    member,
                    now: now(),
                    role: body.role,
                  })
                : updateChannelMemberRole({
                    actorId: actor.id,
                    actorName: actor.name,
                    channel,
                    member,
                    now: now(),
                    role: body.role,
                  });
            const receipt = await persistChannelMemberRoleUpdateResources({
              repository: resourceRepository,
              result,
              workspaceId,
            });

            return jsonResponse({
              auditEvent: result.auditEvent,
              member: result.member,
              message: result.message,
              receipt,
              snapshot: {
                ...snapshot,
                auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
                channelMembers: [
                  result.member,
                  ...snapshot.channelMembers.filter((currentMember) => currentMember.id !== result.member.id),
                ],
                channelMessages: [
                  result.message,
                  ...snapshot.channelMessages.filter((message) => message.id !== result.message.id),
                ],
              },
            });
          }

          const result = removeChannelMemberFromChannel({
            actorId: actor.id,
            actorName: actor.name,
            channel,
            member,
            now: now(),
          });
          const receipt = await persistChannelMemberRemovalResources({
            repository: resourceRepository,
            result,
            workspaceId,
          });

          return jsonResponse({
            auditEvent: result.auditEvent,
            member: result.member,
            message: result.message,
            receipt,
            snapshot: {
              ...snapshot,
              auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
              channels: snapshot.channels.map((currentChannel) =>
                currentChannel.id === result.channel.id ? result.channel : currentChannel,
              ),
              channelMembers: snapshot.channelMembers.filter((currentMember) => currentMember.id !== result.member.id),
              channelMessages: [
                result.message,
                ...snapshot.channelMessages.filter((message) => message.id !== result.message.id),
              ],
            },
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Channel member operation failed.' }, 400);
        }
      }

      const governanceApprovalDecisionMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/governance-approvals\/([^/]+)\/decision$/,
      );
      if (governanceApprovalDecisionMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actorId?: string;
          decision?: unknown;
          rejectionReason?: string;
        }>(request);

        if (!body?.actorId || (body.decision !== 'approve' && body.decision !== 'reject')) {
          return jsonResponse({ error: 'actorId and a valid decision are required.' }, 400);
        }

        const [workspaceId, outboxItemId] = [
          governanceApprovalDecisionMatch[1],
          decodeURIComponent(governanceApprovalDecisionMatch[2]),
        ];
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'approval.decide',
          body,
          idempotencyKey: `governance-approval:${outboxItemId}:${body.decision}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: outboxItemId,
            type: 'approval',
          },
          sourceRefs: [`workflow-outbox:${outboxItemId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const snapshot = await loadGovernanceApprovalDecisionSnapshot(resourceRepository, store, workspaceId);
        const reviewerActorId =
          options.enterpriseAccess && authorization?.decision.allowed
            ? authorization.decision.actorId
            : body.actorId;
        const approvalItem = snapshot.workflowOutboxItems.find((candidate) => candidate.id === outboxItemId);
        const approvalChannelId =
          typeof approvalItem?.payload.channelId === 'string'
            ? approvalItem.payload.channelId
            : approvalItem?.sourceType === 'ActionItem'
              ? snapshot.uiState.selectedChannelId
              : undefined;
        const existingReviewer = approvalChannelId
          ? snapshot.channelMembers.find(
              (member) => member.id === reviewerActorId && member.channelId === approvalChannelId,
            )
          : undefined;
        const reviewerOverride: ChannelMember | undefined =
          options.enterpriseAccess && authorization?.decision.allowed && approvalChannelId
            ? {
                ...(existingReviewer ?? {
                  channelId: approvalChannelId,
                  id: reviewerActorId,
                  kind: 'human' as const,
                  name: reviewerActorId,
                  presence: 'online' as const,
                  role:
                    'matchedRole' in authorization.decision
                      ? (authorization.decision.matchedRole ?? 'enterprise_reviewer')
                      : 'enterprise_reviewer',
                }),
                isAdmin: true,
              }
            : undefined;

        try {
          const result = applyGovernanceApprovalDecision({
            actorId: reviewerActorId,
            actorOverride: reviewerOverride,
            decision: body.decision,
            now: now(),
            outboxItemId,
            rejectionReason: body.rejectionReason,
            snapshot,
          });
          const receipt = await persistGovernanceApprovalDecisionResources({
            repository: resourceRepository,
            result,
            snapshot,
            workspaceId,
          });

          return jsonResponse({
            auditEvents: result.auditEvents,
            message: result.message,
            outboxItem: result.outboxItem,
            receipt,
            snapshot: result.snapshot,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse(
            { error: error instanceof Error ? error.message : 'Governance approval decision failed.' },
            400,
          );
        }
      }

      const channelChildResourceMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/channels\/([^/]+)\/([^/]+)$/);
      if (channelChildResourceMatch && request.method === 'GET') {
        const [, workspaceId, channelId, resourceName] = channelChildResourceMatch;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.read',
          body: undefined,
          idempotencyKey: `channel-child-read:${channelId}:${resourceName}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId,
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `channel-child:${resourceName}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        if (resourceName === 'members') {
          return jsonResponse(
            (await resourceRepository.list(workspaceId, 'channel_members')).filter((item) => item.channelId === channelId),
          );
        }

        if (resourceName === 'messages') {
          return jsonResponse(
            (await resourceRepository.list(workspaceId, 'channel_messages')).filter((item) => item.channelId === channelId),
          );
        }

        if (resourceName === 'daily-diffs') {
          return jsonResponse(
            (await resourceRepository.list(workspaceId, 'cognitive_diffs')).filter((item) => item.channelId === channelId),
          );
        }

        if (resourceName === 'ideas') {
          return jsonResponse(
            (await resourceRepository.list(workspaceId, 'ideas')).filter((item) => item.sourceChannelId === channelId),
          );
        }

        if (resourceName === 'project-packages') {
          const channelIdeaIds = new Set(
            (await resourceRepository.list(workspaceId, 'ideas'))
              .filter((item) => item.sourceChannelId === channelId)
              .map((item) => item.id),
          );

          return jsonResponse(
            (await resourceRepository.list(workspaceId, 'project_initiation_packages')).filter((item) =>
              channelIdeaIds.has(item.ideaId),
            ),
          );
        }

        if (resourceName === 'review-sessions') {
          return jsonResponse(await resourceRepository.list(workspaceId, 'post_launch_review_sessions'));
        }

        if (resourceName === 'external-sources') {
          return jsonResponse(
            (await resourceRepository.list(workspaceId, 'external_information_sources')).filter(
              (item) => item.channelId === channelId,
            ),
          );
        }

        if (resourceName === 'external-scan-runs') {
          return jsonResponse(
            (await resourceRepository.list(workspaceId, 'external_information_scan_runs')).filter(
              (item) => item.channelId === channelId,
            ),
          );
        }
      }

      const projectHandoffMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/project-handoffs$/);
      if (projectHandoffMatch && request.method === 'GET') {
        const workspaceId = projectHandoffMatch[1];
        const requestNow = now();
        const authorization = await authorizeResourceReadEndpointRequest({
          now: requestNow,
          options,
          repository: resourceRepository,
          request,
          tableName: 'project_handoff_payloads',
          workspaceId,
        });

        if (authorization && !authorization.decision.allowed) {
          const rows = await resourceRepository.list(workspaceId, 'project_handoff_payloads');
          const filtered = await filterEnterpriseResourceListRows({
            authorization,
            now: requestNow,
            options,
            repository: resourceRepository,
            rows,
            tableName: 'project_handoff_payloads',
            workspaceId,
          });

          if (filtered) {
            await persistEnterpriseAuthorizationAuditEvent({
              authorization: filtered.authorization,
              repository: resourceRepository,
              workspaceId,
            });

            return jsonResponse(filtered.rows);
          }

          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId,
          });
          return enterpriseForbiddenResponse(authorization);
        }

        await persistEnterpriseAuthorizationAuditEvent({
          authorization,
          repository: resourceRepository,
          workspaceId,
        });

        return jsonResponse(await resourceRepository.list(workspaceId, 'project_handoff_payloads'));
      }

      const postLaunchReviewMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/post-launch-reviews\/([^/]+)$/);
      if (postLaunchReviewMatch && request.method === 'GET') {
        const workspaceId = postLaunchReviewMatch[1];
        const ideaId = decodeURIComponent(postLaunchReviewMatch[2]);
        const targetSystem = url.searchParams.get('targetSystem') ?? 'generic';

        if (!isProjectManagementTargetSystem(targetSystem)) {
          return jsonResponse({ error: 'targetSystem is invalid.' }, 400);
        }

        const requestNow = now();
        const packageId = `pip-${ideaId}`;
        const authorization = await authorizeResourceReadEndpointRequest({
          now: requestNow,
          options,
          repository: resourceRepository,
          request,
          resourceId: `review-session-${packageId}`,
          tableName: 'post_launch_review_sessions',
          targetOverrides: await buildProjectPackageReadTargetsForPackageId(
            resourceRepository,
            workspaceId,
            packageId,
            packageId,
          ),
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId,
          });

          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          return jsonResponse(
            buildPostLaunchReviewBundle({
              ideaId,
              snapshot: await loadPostLaunchReviewSnapshot(resourceRepository, store, workspaceId),
              targetSystem,
            }),
          );
        } catch (error) {
          return jsonResponse({ error: error instanceof Error ? error.message : 'Post-launch review failed.' }, 404);
        }
      }

      const workerOperationsMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/worker-operations$/);
      if (workerOperationsMatch && request.method === 'GET') {
        const workspaceId = workerOperationsMatch[1];
        const authorizationResponse = await authorizeAuditReadEndpoint({
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resourceId: `worker-operations:${workspaceId}`,
          workspaceId,
        });

        if (authorizationResponse) {
          return authorizationResponse;
        }

        const [
          actions,
          agentRuntimeRuns,
          auditEvents,
          backendResourceMutationReceipts,
          backendWorkerCycles,
          channelWorkflowSnapshot,
          channelMembers,
          connectorJobs,
          connectorRemediationRecords,
          connectorWorkerRuns,
          knowledgeInteractions,
          opportunities,
          productionWorkOrders,
          signals,
          workflowOutboxItems,
          workflowOutboxWorkerRuns,
        ] = await Promise.all([
          resourceRepository.list(workspaceId, 'actions'),
          resourceRepository.list(workspaceId, 'agent_runtime_runs'),
          resourceRepository.list(workspaceId, 'audit_events'),
          resourceRepository.list(workspaceId, 'backend_resource_mutation_receipts'),
          resourceRepository.list(workspaceId, 'backend_worker_cycles'),
          store.getSnapshot(workspaceId),
          resourceRepository.list(workspaceId, 'channel_members'),
          resourceRepository.list(workspaceId, 'connector_jobs'),
          resourceRepository.list(workspaceId, 'connector_remediation_records'),
          resourceRepository.list(workspaceId, 'connector_worker_runs'),
          resourceRepository.list(workspaceId, 'knowledge_interaction_records'),
          resourceRepository.list(workspaceId, 'opportunities'),
          resourceRepository.list(workspaceId, 'production_work_orders'),
          resourceRepository.list(workspaceId, 'signals'),
          resourceRepository.list(workspaceId, 'workflow_outbox_items'),
          resourceRepository.list(workspaceId, 'workflow_outbox_worker_runs'),
        ]);
        const overview = buildWorkerOperationsOverview({
          actions,
          agentRuntimeRuns,
          agentTraceProjection: buildAgentTraceProjection(agentRuntimeRuns, channelMembers),
          auditEvents,
          backendResourceMutationReceipts,
          backendWorkerCycles,
          channelWorkflowRuns: channelWorkflowSnapshot.channelWorkflowRuns,
          connectorJobs,
          connectorRemediationRecords,
          connectorWorkerRuns,
          knowledgeInteractions,
          now: now(),
          opportunities,
          productionWorkOrders,
          signals,
          workflowOutboxItems,
          workflowOutboxWorkerRuns,
        });

        return jsonResponse({
          actions,
          agentRuntimeRuns,
          auditEvents,
          backendResourceMutationReceipts,
          backendWorkerCycles,
          channelWorkflowRuns: channelWorkflowSnapshot.channelWorkflowRuns,
          connectorJobs,
          connectorRemediationRecords,
          connectorWorkerRuns,
          overview,
          productionWorkOrders,
          workflowOutboxItems,
          workflowOutboxWorkerRuns,
        });
      }

      const workerHealthMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/worker-health$/);
      if (workerHealthMatch && request.method === 'GET') {
        const workspaceId = workerHealthMatch[1];
        const requestNow = now();
        const authorizationResponse = await authorizeAuditReadEndpoint({
          now: requestNow,
          options,
          repository: resourceRepository,
          request,
          resourceId: `worker-health:${workspaceId}`,
          workspaceId,
        });

        if (authorizationResponse) {
          return authorizationResponse;
        }

        const [
          actions,
          agentRuntimeRuns,
          auditEvents,
          backendResourceMutationReceipts,
          backendWorkerCycles,
          channelMembers,
          connectorJobs,
          connectorWorkerRuns,
          knowledgeInteractions,
          opportunities,
          productionWorkOrders,
          signals,
          workflowOutboxItems,
          workflowOutboxWorkerRuns,
        ] = await Promise.all([
          resourceRepository.list(workspaceId, 'actions'),
          resourceRepository.list(workspaceId, 'agent_runtime_runs'),
          resourceRepository.list(workspaceId, 'audit_events'),
          resourceRepository.list(workspaceId, 'backend_resource_mutation_receipts'),
          resourceRepository.list(workspaceId, 'backend_worker_cycles'),
          resourceRepository.list(workspaceId, 'channel_members'),
          resourceRepository.list(workspaceId, 'connector_jobs'),
          resourceRepository.list(workspaceId, 'connector_worker_runs'),
          resourceRepository.list(workspaceId, 'knowledge_interaction_records'),
          resourceRepository.list(workspaceId, 'opportunities'),
          resourceRepository.list(workspaceId, 'production_work_orders'),
          resourceRepository.list(workspaceId, 'signals'),
          resourceRepository.list(workspaceId, 'workflow_outbox_items'),
          resourceRepository.list(workspaceId, 'workflow_outbox_worker_runs'),
        ]);
        const overview = buildWorkerOperationsOverview({
          actions,
          agentRuntimeRuns,
          agentTraceProjection: buildAgentTraceProjection(agentRuntimeRuns, channelMembers),
          auditEvents,
          backendResourceMutationReceipts,
          backendWorkerCycles,
          connectorJobs,
          connectorWorkerRuns,
          knowledgeInteractions,
          now: requestNow,
          opportunities,
          productionWorkOrders,
          signals,
          workflowOutboxItems,
          workflowOutboxWorkerRuns,
        });

        return jsonResponse(
          buildWorkerHealthProbe(overview, {
            checkedAt: requestNow,
            workspaceId,
          }),
        );
      }

      const workspaceMetricsMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/metrics$/);
      if (workspaceMetricsMatch && request.method === 'GET') {
        const workspaceId = workspaceMetricsMatch[1];
        const authorizationResponse = await authorizeAuditReadEndpoint({
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resourceId: `metrics:${workspaceId}`,
          workspaceId,
        });

        if (authorizationResponse) {
          return authorizationResponse;
        }

        const [
          actions,
          agentRuntimeRuns,
          auditEvents,
          backendResourceMutationReceipts,
          backendWorkerCycles,
          channelMembers,
          connectorJobs,
          connectorWorkerRuns,
          knowledgeInteractions,
          opportunities,
          productionWorkOrders,
          signals,
          workflowOutboxItems,
          workflowOutboxWorkerRuns,
        ] = await Promise.all([
          resourceRepository.list(workspaceId, 'actions'),
          resourceRepository.list(workspaceId, 'agent_runtime_runs'),
          resourceRepository.list(workspaceId, 'audit_events'),
          resourceRepository.list(workspaceId, 'backend_resource_mutation_receipts'),
          resourceRepository.list(workspaceId, 'backend_worker_cycles'),
          resourceRepository.list(workspaceId, 'channel_members'),
          resourceRepository.list(workspaceId, 'connector_jobs'),
          resourceRepository.list(workspaceId, 'connector_worker_runs'),
          resourceRepository.list(workspaceId, 'knowledge_interaction_records'),
          resourceRepository.list(workspaceId, 'opportunities'),
          resourceRepository.list(workspaceId, 'production_work_orders'),
          resourceRepository.list(workspaceId, 'signals'),
          resourceRepository.list(workspaceId, 'workflow_outbox_items'),
          resourceRepository.list(workspaceId, 'workflow_outbox_worker_runs'),
        ]);
        const overview = buildWorkerOperationsOverview({
          actions,
          agentRuntimeRuns,
          agentTraceProjection: buildAgentTraceProjection(agentRuntimeRuns, channelMembers),
          auditEvents,
          backendResourceMutationReceipts,
          backendWorkerCycles,
          connectorJobs,
          connectorWorkerRuns,
          knowledgeInteractions,
          now: now(),
          opportunities,
          productionWorkOrders,
          signals,
          workflowOutboxItems,
          workflowOutboxWorkerRuns,
        });

        return textResponse(
          buildWorkerOperationsPrometheusMetrics({
            auditEvents,
            connectorJobs,
            connectorWorkerRuns,
            overview,
            tenantId: options.enterpriseAccess?.tenantId,
            workspaceId,
          }),
          200,
          'text/plain; version=0.0.4; charset=utf-8',
        );
      }

      const innovationOperationsMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/operations\/innovation$/);
      if (innovationOperationsMatch && request.method === 'GET') {
        const workspaceId = innovationOperationsMatch[1];
        const authorizationResponse = await authorizeAuditReadEndpoint({
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resourceId: `operations:innovation:${workspaceId}`,
          workspaceId,
        });

        if (authorizationResponse) {
          return authorizationResponse;
        }

        const [
          actions,
          agentRuntimeRuns,
          auditEvents,
          backendResourceMutationReceipts,
          backendWorkerCycles,
          channelMembers,
          connectorJobs,
          knowledgeInteractions,
          opportunities,
          signals,
          workflowOutboxItems,
          workflowOutboxWorkerRuns,
        ] = await Promise.all([
          resourceRepository.list(workspaceId, 'actions'),
          resourceRepository.list(workspaceId, 'agent_runtime_runs'),
          resourceRepository.list(workspaceId, 'audit_events'),
          resourceRepository.list(workspaceId, 'backend_resource_mutation_receipts'),
          resourceRepository.list(workspaceId, 'backend_worker_cycles'),
          resourceRepository.list(workspaceId, 'channel_members'),
          resourceRepository.list(workspaceId, 'connector_jobs'),
          resourceRepository.list(workspaceId, 'knowledge_interaction_records'),
          resourceRepository.list(workspaceId, 'opportunities'),
          resourceRepository.list(workspaceId, 'signals'),
          resourceRepository.list(workspaceId, 'workflow_outbox_items'),
          resourceRepository.list(workspaceId, 'workflow_outbox_worker_runs'),
        ]);
        const overview = buildWorkerOperationsOverview({
          actions,
          agentRuntimeRuns,
          agentTraceProjection: buildAgentTraceProjection(agentRuntimeRuns, channelMembers),
          auditEvents,
          backendResourceMutationReceipts,
          backendWorkerCycles,
          connectorJobs,
          knowledgeInteractions,
          now: now(),
          opportunities,
          signals,
          workflowOutboxItems,
          workflowOutboxWorkerRuns,
        });

        return jsonResponse({
          failureSignals: overview.failureSignals.filter((signal) =>
            ['knowledge_platform', 'innovation_signal'].includes(signal.source),
          ),
          summary: overview.innovationSummary,
        });
      }

      const identityContextMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/identity\/context$/);
      if (identityContextMatch && request.method === 'GET') {
        const userId = url.searchParams.get('userId');
        const channelId = url.searchParams.get('channelId');

        if (!userId || !channelId) {
          return jsonResponse({ error: 'userId and channelId are required.' }, 400);
        }

        const workspaceId = identityContextMatch[1];
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'channel.read',
          body: undefined,
          idempotencyKey: `identity-context:${workspaceId}:${channelId}:${userId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${channelId}`, `user:${userId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        if (options.enterpriseAccess) {
          const identity = readEnterpriseRequestIdentity(request, undefined, { enterpriseRequired: true });

          if (identity.actor !== userId) {
            return jsonResponse({ error: 'Identity context can only be read by the same enterprise actor.' }, 403);
          }
        }

        const snapshot = await store.getSnapshot(workspaceId);
        return jsonResponse(
          resolveChannelAccessContext({
            channelId,
            channelMembers: snapshot.channelMembers,
            userId,
            users: buildWorkspaceUsersFromChannelMembers(snapshot.channelMembers),
          }),
        );
      }

      const adminApprovalTokenMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/approvals\/admin-token$/);
      if (adminApprovalTokenMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          channelId?: string;
          operation?: string;
          ttlMinutes?: number;
          userId?: string;
        }>(request);

        if (!body?.channelId || !body.userId || !body.operation) {
          return jsonResponse({ error: 'channelId, userId, and operation are required.' }, 400);
        }

        const workspaceId = adminApprovalTokenMatch[1];
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'approval.request',
          body,
          idempotencyKey: `admin-approval-token:${workspaceId}:${body.channelId}:${body.operation}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId: body.channelId,
            id: `admin-token:${body.channelId}:${body.operation}`,
            type: 'approval',
          },
          sourceRefs: [`channel:${body.channelId}`, `operation:${body.operation}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const tokenActorId =
          options.enterpriseAccess && authorization?.decision.allowed
            ? authorization.decision.actorId
            : body.userId;

        if (options.enterpriseAccess && body.userId !== tokenActorId) {
          return jsonResponse(
            { error: 'Enterprise approval tokens can only be minted for the requesting actor.' },
            403,
          );
        }

        const snapshot = await store.getSnapshot(workspaceId);
        if (!options.enterpriseAccess) {
          const context = resolveChannelAccessContext({
            channelId: body.channelId,
            channelMembers: snapshot.channelMembers,
            userId: tokenActorId,
            users: buildWorkspaceUsersFromChannelMembers(snapshot.channelMembers),
          });

          if (!context.canApproveKnowledge && !context.canApproveHighRiskActions) {
            return jsonResponse({ error: 'Only channel admins can mint approval tokens.', context }, 403);
          }
        }

        return jsonResponse(
          createAdminApprovalToken({
            actorId: tokenActorId,
            channelId: body.channelId,
            issuedAt: now(),
            operation: body.operation,
            ttlMinutes: body.ttlMinutes,
            workspaceId,
          }),
        );
      }

      if (pathname === '/api/external-scanner/webhooks/results' && request.method === 'POST') {
        const body = await readJsonBody<{
          actor?: string;
          actorType?: unknown;
          jobId?: string;
          workspaceId?: string;
          packet?: unknown;
        }>(request);
        const packetCandidate = body?.packet ?? body;
        const packet = isExternalScannerResultPacketV2(packetCandidate)
          ? downgradeExternalScannerResultPacketV2(packetCandidate)
          : (packetCandidate as ExternalScannerResultPacket | undefined);

        if (!isExternalScannerResultPacket(packet)) {
          return jsonResponse({ error: 'A valid external scanner result packet is required.' }, 400);
        }

        const workspaceId = getWorkspaceId(undefined, body);
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'scanner.result_ingest',
          body,
          idempotencyKey: packet.idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: packet.externalRunId,
            type: 'scanner_run',
          },
          sourceRefs: [`external-source:${packet.sourceId}`, ...(body?.jobId ? [`external-scanner-job:${body.jobId}`] : [])],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const snapshot = await loadExternalScannerResultSnapshot(resourceRepository, store, workspaceId);
        const source = snapshot.externalInformationSources.find((item) => item.id === packet.sourceId);
        const job = body?.jobId
          ? snapshot.externalScannerJobs.find((item) => item.id === body.jobId)
          : undefined;

        if (!source) {
          return jsonResponse({ error: `External information source ${packet.sourceId} was not found.` }, 404);
        }

        if (body?.jobId && !job) {
          return jsonResponse({ error: `External scanner job ${body.jobId} was not found.` }, 404);
        }

        if (source.channelId !== packet.channelId) {
          return jsonResponse(
            {
              error: `External scanner packet channel ${packet.channelId} does not match source channel ${source.channelId}.`,
            },
            409,
          );
        }

        const existingRun = snapshot.externalInformationScanRuns.find(
          (item) => item.idempotencyKey === packet.idempotencyKey,
        );

        if (existingRun) {
          return jsonResponse({
            snapshot,
            scanRun: existingRun,
            idempotent: true,
          });
        }

        const scanRun = {
          ...acceptExternalScannerResultPacket(source, packet, now()),
          receivedBy: resolveCommandActor({
            authorization,
            body,
            fallback: 'external-scanner-service',
            options,
            request,
          }),
        };
        const updatedSource = {
          ...source,
          lastScannedAt: packet.fetchedAt,
        };
        const updatedJob = job
          ? {
              ...job,
              status: packet.status === 'succeeded' ? ('accepted' as const) : ('failed' as const),
            }
          : undefined;

        try {
          const receipt = await persistExternalScannerResultResources({
            repository: resourceRepository,
            scanRun,
            source,
            updatedJob,
            updatedSource,
            workspaceId,
          });
          const updatedSnapshot = {
            ...snapshot,
            externalInformationSources: snapshot.externalInformationSources.map((item) =>
              item.id === source.id ? updatedSource : item,
            ),
            externalScannerJobs: updatedJob
              ? snapshot.externalScannerJobs.map((item) => (item.id === updatedJob.id ? updatedJob : item))
              : snapshot.externalScannerJobs,
            externalInformationScanRuns: [scanRun, ...snapshot.externalInformationScanRuns].slice(0, 100),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            scanRun,
            receipt,
            idempotent: false,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'External scanner result failed.' }, 400);
        }
      }

      const reviewKnowledgeIntakeSyncMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/commands\/review-knowledge-intake-sync$/,
      );
      if (reviewKnowledgeIntakeSyncMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          ideaId?: string;
          actor?: string;
          targetSystem?: unknown;
        }>(request);

        if (!body?.ideaId) {
          return jsonResponse({ error: 'ideaId is required.' }, 400);
        }

        const workspaceId = reviewKnowledgeIntakeSyncMatch[1];
        const targetSystem = isProjectManagementTargetSystem(body.targetSystem) ? body.targetSystem : 'generic';
        const snapshot = await loadReviewKnowledgeIntakeSyncSnapshot(resourceRepository, store, workspaceId);
        const idea = snapshot.ideas.find((item) => item.id === body.ideaId);
        const opportunity =
          snapshot.opportunities.find((item) => item.relatedIdeaIds.includes(body.ideaId!)) ??
          snapshot.opportunities.find((item) => item.channelIds.includes(idea?.sourceChannelId ?? ''));

        if (!idea) {
          return jsonResponse({ error: `Idea ${body.ideaId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'knowledge.sync',
          body,
          idempotencyKey: `review-knowledge-intake-sync:${body.ideaId}:${targetSystem}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: `review-knowledge-intake:${idea.id}`,
            type: 'knowledge_interaction',
          },
          sourceRefs: [`idea:${idea.id}`, `channel:${idea.sourceChannelId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const bundle = buildPostLaunchReviewBundle({
            ideaId: body.ideaId,
            snapshot,
            targetSystem,
          });
          const result = applyReviewKnowledgeIntakeSync({
            actor: resolveCommandActor({
              authorization,
              body,
              fallback: 'review-admin',
              options,
              request,
            }),
            channelId: idea.sourceChannelId,
            knowledgeIntakePackage: bundle.knowledgeIntakePackage,
            knowledgeInteractionRecords: snapshot.knowledgeInteractionRecords,
            now: now(),
            opportunityId: opportunity?.id,
          });
          const receipt = await persistReviewKnowledgeIntakeSyncResources({
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const updatedSnapshot = {
            ...snapshot,
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
            knowledgeInteractionRecords: result.patch.knowledgeInteractionRecords,
            workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, result.outboxItems),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            idempotentReplay: result.idempotentReplay,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse(
            { error: error instanceof Error ? error.message : 'Review knowledge intake sync failed.' },
            400,
          );
        }
      }

      const knowledgePlatformCallbackMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/commands\/knowledge-platform-callback$/,
      );
      if (knowledgePlatformCallbackMatch && request.method === 'POST') {
        const rawBody = await request.text();
        if (knowledgeCallbackSharedSecret) {
          const verification = verifyKnowledgeCallbackSignature({
            body: rawBody,
            now,
            secret: knowledgeCallbackSharedSecret,
            signatureHeader: request.headers.get(knowledgeCallbackSignatureHeader),
            timestamp: request.headers.get(knowledgeCallbackTimestampHeader) ?? '',
          });

          if (!verification.ok) {
            return jsonResponse(
              {
                error: verification.errorMessage,
                errorCode: verification.errorCode,
              },
              401,
            );
          }
        }

        const body = parseJsonBodyText<{
          actor?: string;
          actorType?: unknown;
          callback?: unknown;
          data?: unknown;
          event?: unknown;
          id?: unknown;
          timestamp?: unknown;
        }>(rawBody);
        const workspaceId = knowledgePlatformCallbackMatch[1];
        const callback = normalizeKnowledgePlatformCallbackBody({
          defaultOccurredAt: now(),
          input: body,
          workspaceId,
        });

        if (!callback) {
          return jsonResponse({ error: 'A valid knowledge platform callback is required.' }, 400);
        }
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'knowledge.approve_callback',
          body,
          idempotencyKey: callback.id,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: callback.id,
            type: 'knowledge_interaction',
          },
          sourceRefs: callback.sourceRefs,
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const snapshot = await loadKnowledgePlatformCallbackSnapshot(resourceRepository, store, workspaceId);
        const result = applyKnowledgePlatformCallback({
          actor: resolveCommandActor({
            authorization,
            body,
            fallback: 'knowledge-webhook',
            options,
            request,
          }),
          callback,
          knowledgeInteractionRecords: snapshot.knowledgeInteractionRecords,
          opportunityRows: snapshot.opportunities,
          signalRows: snapshot.signals,
          snapshot,
        });
        const interactionId = result.auditEvent.targetId;
        const ontologyChangeMessageResult =
          callback.kind === 'ontologyChangeTaskCreated' && callback.channelId
            ? (() => {
                const channel = snapshot.channels.find((candidate) => candidate.id === callback.channelId);
                if (!channel) {
                  return undefined;
                }

                return createBackendChannelMessage({
                  actor: resolveChannelWebhookActor({
                    channelId: channel.id,
                    fallbackName: 'OntoCore',
                    fallbackRole: '知识平台',
                    snapshot,
                  }),
                  channel,
                  content: buildOntologyChangeChannelMessageContent(callback),
                  kind: 'ai_insight',
                  messageId: `message-knowledge-callback-${compactSignalHubContractId(callback.id)}`,
                  now: callback.occurredAt,
                  sourceRefs: uniqueStrings([`knowledge-callback:${callback.id}`, ...callback.sourceRefs]),
                  workflowActions: callback.reviewUrl
                    ? [
                        {
                          description: '打开 OntoCore 审阅本体变更任务。',
                          href: callback.reviewUrl,
                          kind: 'external_link',
                          label: 'Review in OntoCore',
                          value: callback.taskId ?? callback.id,
                          variant: 'primary',
                        },
                      ]
                    : undefined,
                });
              })()
            : undefined;

        try {
          const persistResult = await persistKnowledgePlatformCallbackResources({
            callbackId: callback.id,
            ...(ontologyChangeMessageResult
              ? {
                  extraAuditEvents: [ontologyChangeMessageResult.auditEvent],
                  extraMessages: [ontologyChangeMessageResult.message],
                }
              : {}),
            interactionId,
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(result.patch);
          const replayedOutboxItems = snapshot.workflowOutboxItems.filter((item) => item.sourceId === interactionId);
          const updatedSnapshot =
            result.idempotentReplay || persistResult.idempotentReplay
              ? snapshot
              : {
                  ...snapshot,
                  ...snapshotPatch,
                  ...(ontologyChangeMessageResult
                    ? {
                        channelMessages: [
                          ontologyChangeMessageResult.message,
                          ...snapshot.channelMessages.filter((message) => message.id !== ontologyChangeMessageResult.message.id),
                        ],
                      }
                    : {}),
                  workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, result.outboxItems),
                  auditEvents: ontologyChangeMessageResult
                    ? pushAuditEvent(
                        pushAuditEvent(snapshot.auditEvents, ontologyChangeMessageResult.auditEvent),
                        result.auditEvent,
                      )
                    : pushAuditEvent(snapshot.auditEvents, result.auditEvent),
                };
          const fanout =
            callback.kind === 'ontologyChangeTaskCreated' && !persistResult.idempotentReplay
              ? {
                  jira: await (async () => {
                    try {
                      return await postJiraOntologyChangeFanout(callback);
                    } catch (error) {
                      return {
                        error: error instanceof Error ? error.message : 'Jira fan-out failed.',
                        ok: false as const,
                      };
                    }
                  })(),
                  slack: await (async () => {
                    try {
                      return await postSlackOntologyChangeFanout(callback);
                    } catch (error) {
                      return {
                        error: error instanceof Error ? error.message : 'Slack fan-out failed.',
                        ok: false as const,
                      };
                    }
                  })(),
                }
              : undefined;
          const fanoutAuditEvents = fanout
            ? buildOntologyChangeFanoutAuditEvents({
                callback,
                fanout,
                occurredAt: now(),
                workspaceId,
              })
            : [];
          let fanoutAuditReceipt: BackendResourceMutationBatchReceipt | undefined;
          let fanoutAuditError: string | undefined;

          if (fanoutAuditEvents.length > 0) {
            try {
              const fanoutAuditPersistResult = await persistNexaosIntegrationResources({
                auditEvents: fanoutAuditEvents,
                batchId: `resource-batch-knowledge-callback-fanout-${compactSignalHubContractId(callback.id)}`,
                idempotencyKey: `resource-batch:knowledge-callback-fanout:${workspaceId}:${callback.id}`,
                operation: '记录 OntoCore callback fan-out 结果',
                repository: resourceRepository,
                startedAt: now(),
                workspaceId,
              });
              fanoutAuditReceipt = fanoutAuditPersistResult.receipt;
            } catch (error) {
              fanoutAuditError =
                error instanceof Error ? error.message : 'Persisting OntoCore callback fan-out audit events failed.';
            }
          }
          const responseSnapshot =
            fanoutAuditEvents.length > 0 && !fanoutAuditError
              ? {
                  ...updatedSnapshot,
                  auditEvents: fanoutAuditEvents.reduce(
                    (events, event) => pushAuditEvent(events, event),
                    updatedSnapshot.auditEvents,
                  ),
                }
              : updatedSnapshot;

          // 回写内存 store(与普通消息 handler 一致),否则本体变更卡片只落 repository、
          // 而频道消息读取走内存 store → 卡片不可见。responseSnapshot 已含卡片消息。
          await store.putSnapshot(workspaceId, responseSnapshot);

          return jsonResponse({
            snapshot: responseSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            ...(fanout ? { fanout } : {}),
            ...(fanoutAuditEvents.length > 0 ? { fanoutAuditEvents } : {}),
            ...(fanoutAuditReceipt ? { fanoutAuditReceipt } : {}),
            ...(fanoutAuditError ? { fanoutAuditError } : {}),
            idempotentReplay: result.idempotentReplay || persistResult.idempotentReplay || undefined,
            outboxItems: result.idempotentReplay ? replayedOutboxItems : result.outboxItems,
            receipt: persistResult.receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse(
            { error: error instanceof Error ? error.message : 'Knowledge platform callback failed.' },
            400,
          );
        }
      }

      const agentHubHitlPassbackMatch = pathname.match(/^\/api\/executions\/([^/]+)\/approve$/);
      const workspaceAgentHubHitlPassbackMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/agenthub\/executions\/([^/]+)\/human-input$/,
      );
      if ((agentHubHitlPassbackMatch || workspaceAgentHubHitlPassbackMatch) && request.method === 'POST') {
        const body = await readJsonBody<unknown>(request);
        let hitlDecision: AgentHubHitlDecisionBody;

        try {
          hitlDecision = parseAgentHubHitlDecisionBody(body);
        } catch (error) {
          return jsonResponse(
            { error: error instanceof Error ? error.message : 'A valid AgentHub HITL decision body is required.' },
            400,
          );
        }

        const routeWorkspaceId = workspaceAgentHubHitlPassbackMatch
          ? decodeURIComponent(workspaceAgentHubHitlPassbackMatch[1])
          : undefined;
        const executionId = decodeURIComponent(
          workspaceAgentHubHitlPassbackMatch
            ? workspaceAgentHubHitlPassbackMatch[2]
            : agentHubHitlPassbackMatch?.[1] ?? '',
        );
        const workspaceId = routeWorkspaceId ?? (await resolveWorkspaceIdByAgentHubExecutionId(executionId));
        if (!workspaceId) {
          return jsonResponse({ error: 'Unable to resolve workspace for AgentHub execution.' }, 404);
        }

        const snapshot = await loadAgentRuntimeSnapshot(resourceRepository, store, workspaceId);
        const existingRun = findAgentRuntimeRunByExecutionId(snapshot.agentRuntimeRuns, executionId);
        if (!existingRun) {
          return jsonResponse({ error: 'AgentHub execution run was not found.' }, 404);
        }

        if (!existingRun.channelId) {
          return jsonResponse({ error: 'AgentHub HITL decisions require a channel-scoped run.' }, 400);
        }

        const channel = snapshot.channels.find((candidate) => candidate.id === existingRun.channelId);
        if (!channel) {
          return jsonResponse({ error: 'AgentHub HITL channel was not found.' }, 404);
        }

        const hitlIdempotencyKey = buildAgentHubHitlIdempotencyKey({
          actorId: hitlDecision.actorId,
          decision: hitlDecision.decision,
          executionId,
          workspaceId,
        });
        const batchId = `resource-batch-agenthub-hitl-${compactSignalHubContractId(hitlIdempotencyKey)}`;
        const receiptIdempotencyKey = `resource-batch:${hitlIdempotencyKey}`;
        const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(
          resourceRepository,
          workspaceId,
          receiptIdempotencyKey,
        );

        if (existingReceipt) {
          return jsonResponse({
            agentRun: existingRun,
            executionId,
            idempotentReplay: true,
            receipt: await recordResourceMutationReceiptReplay({
              batchId,
              now: now(),
              repository: resourceRepository,
              receipt: existingReceipt,
              workspaceId,
            }),
            workspaceId,
          });
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'approval.decide',
          body,
          idempotencyKey: hitlIdempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId: channel.id,
            id: executionId,
            type: 'approval',
          },
          sourceRefs: [`agenthub-execution:${executionId}`, `channel:${channel.id}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const actorId =
          options.enterpriseAccess && authorization?.decision.allowed
            ? authorization.decision.actorId
            : hitlDecision.actorId;
        const actorMembership = snapshot.channelMembers.find(
          (member) => member.channelId === channel.id && member.id === actorId && member.kind === 'human',
        );
        if (!options.enterpriseAccess && !actorMembership) {
          return jsonResponse({ error: 'Only channel members can submit AgentHub HITL decisions.' }, 403);
        }

        if (existingRun.status !== 'blocked' || existingRun.approvalStatus !== 'pending') {
          return jsonResponse({ error: 'AgentHub execution is not waiting for human input.' }, 409);
        }

        if (!agentHubBaseUrl || !agentHubServiceJwt) {
          return jsonResponse({ error: 'AgentHub is not configured for HITL passback.' }, 503);
        }

        const submittedAt = now();
        const hitlContext = {
          ...hitlDecision,
          actorId,
          channelId: channel.id,
          executionId,
          submittedAt,
          workspaceId,
        };
        const agentHubRequest = buildAgentHubHumanInputRequest(hitlContext);
        let agentHubResponse: Response;

        try {
          agentHubResponse = await agentHubFetchFn(
            `${agentHubBaseUrl}/api/executions/${encodeURIComponent(executionId)}/human-input`,
            {
              method: 'POST',
              headers: {
                authorization: `Bearer ${agentHubServiceJwt}`,
                'content-type': 'application/json',
                'idempotency-key': hitlIdempotencyKey,
              },
              body: JSON.stringify(agentHubRequest),
            },
          );
        } catch (error) {
          return jsonResponse(
            { error: error instanceof Error ? error.message : 'AgentHub HITL passback request failed.' },
            502,
          );
        }

        const agentHubResponseBody = await readRemoteJsonBody(agentHubResponse);
        if (!agentHubResponse.ok) {
          return jsonResponse(
            {
              error: `AgentHub HITL passback failed with HTTP ${agentHubResponse.status}.`,
              responseBody: agentHubResponseBody,
            },
            502,
          );
        }

        const nextRun = applyAgentHubHitlPassbackToRun(existingRun, hitlContext);
        const auditEvent = buildAgentHubHitlPassbackAuditEvent(hitlContext);
        const persistResult = await persistNexaosIntegrationResources({
          agentRuns: [nextRun],
          auditEvents: [auditEvent],
          batchId,
          idempotencyKey: receiptIdempotencyKey,
          operation: '转发 AgentHub HITL 人工确认',
          repository: resourceRepository,
          startedAt: submittedAt,
          workspaceId,
        });
        const updatedSnapshot =
          persistResult.idempotentReplay
            ? snapshot
            : {
                ...snapshot,
                agentRuntimeRuns: [
                  nextRun,
                  ...snapshot.agentRuntimeRuns.filter((run) => run.id !== nextRun.id),
                ],
                auditEvents: pushAuditEvent(snapshot.auditEvents, auditEvent),
              };

        return jsonResponse({
          agentHubReceipt: {
            responseBody: agentHubResponseBody,
            responseStatus: agentHubResponse.status,
          },
          agentRun: nextRun,
          auditEvent,
          decision: hitlDecision.decision,
          idempotentReplay: persistResult.idempotentReplay || undefined,
          receipt: persistResult.receipt,
          snapshot: updatedSnapshot,
          workspaceId,
        });
      }

      if (pathname === '/api/webhooks/agenthub' && request.method === 'POST') {
        const rawBody = await request.text();
        if (agentHubWebhookSecret) {
          const verification = verifyRawWebhookSignature({
            body: rawBody,
            prefix: 'v1=',
            secret: agentHubWebhookSecret,
            signatureHeader: request.headers.get('x-agenthub-signature'),
          });

          if (!verification.ok) {
            return jsonResponse(
              {
                error: verification.errorMessage,
                errorCode: verification.errorCode,
              },
              401,
            );
          }
        }

        const body = parseJsonBodyText<unknown>(rawBody);
        if (!isAgentHubWebhookEvent(body)) {
          return jsonResponse({ error: 'A valid AgentHub webhook event is required.' }, 400);
        }

        const workspaceId = await resolveWorkspaceIdForAgentHubEvent(body);
        if (!workspaceId) {
          return jsonResponse({ error: 'Unable to resolve workspace for AgentHub webhook.' }, 404);
        }

        const snapshot = await loadAgentRuntimeSnapshot(resourceRepository, store, workspaceId);
        const occurredAt = readOptionalString('timestamp' in body ? body.timestamp : undefined) ?? now();

        if (body.event === 'execution.replied') {
          const existingRun = findAgentRuntimeRunByExecutionId(snapshot.agentRuntimeRuns, body.data.executionId);
          const channel = snapshot.channels.find((candidate) => candidate.id === body.data.channelId);
          if (!channel) {
            return jsonResponse({ error: `Channel ${body.data.channelId} was not found.` }, 404);
          }

          const rootMessage =
            (readOptionalString(body.data.rootMessageId)
              ? snapshot.channelMessages.find((message) => message.id === body.data.rootMessageId)
              : undefined) ??
            (readOptionalString(body.data.threadId)
              ? snapshot.channelMessages.find(
                  (message) =>
                    message.id ===
                    snapshot.channelThreads.find((thread) => thread.id === body.data.threadId)?.rootMessageId,
                )
              : undefined);
          const messageResult = createBackendChannelMessage({
            actor: resolveChannelWebhookActor({
              agentId: body.data.agentId,
              channelId: channel.id,
              fallbackName: 'AgentHub',
              fallbackRole: '外部 Agent',
              snapshot,
            }),
            channel,
            content: buildAgentHubReplyMessageContent(body),
            kind: 'ai_insight',
            messageId: `message-agenthub-${compactSignalHubContractId(body.id)}`,
            now: occurredAt,
            ...(rootMessage ? { replyToMessage: rootMessage } : {}),
            sourceRefs: uniqueStrings([
              `agenthub:event:${body.id}`,
              `agenthub:execution:${body.data.executionId}`,
              ...getAgentHubReplyCitationSourceRefs(body),
            ]),
            workflowActions: buildAgentHubReplyWorkflowActions(body),
          });
          const status = body.data.status ?? 'completed';
          const nextRun: AgentRuntimeRun = existingRun
            ? {
                ...existingRun,
                actor: existingRun.actor || body.data.agentId,
                channelId: channel.id,
                ...(status === 'failed' ? { error: body.data.text } : {}),
                completedAt: status === 'completed' || status === 'failed' ? occurredAt : existingRun.completedAt,
                outputRefs: uniqueStrings([...existingRun.outputRefs, messageResult.message.id]),
                outputSummary: body.data.text,
                status: toAgentHubRunStatus(status),
              }
            : {
                id: `agent-run-agenthub-${compactSignalHubContractId(body.data.executionId)}`,
                taskKind: 'discussion_intervention',
                actor: body.data.agentId,
                status: toAgentHubRunStatus(status),
                startedAt: occurredAt,
                ...(status === 'completed' || status === 'failed' ? { completedAt: occurredAt } : {}),
                channelId: channel.id,
                inputRefs: [`agenthub-execution:${body.data.executionId}`],
                outputRefs: [messageResult.message.id],
                outputSummary: body.data.text,
                riskLevel: 'L1',
                approvalStatus: status === 'paused_for_human' ? 'pending' : 'not_required',
                ...(status === 'failed' ? { error: body.data.text } : {}),
              };
          const auditEvent: AuditEvent = {
            id: `audit-agenthub-webhook-${compactSignalHubContractId(body.id)}`,
            action: 'agent.invoked',
            actor: 'AgentHub',
            targetId: body.data.executionId,
            targetType: 'AgentInvocation',
            channelId: channel.id,
            createdAt: occurredAt,
            sourceRefs: uniqueStrings([
              `agenthub:event:${body.id}`,
              `agenthub:execution:${body.data.executionId}`,
            ]),
            summary: '接收 AgentHub 对话回复回调',
            metadata: {
              agentId: body.data.agentId,
              orgId: body.data.orgId,
              status,
              workspaceId,
              ...(body.data.threadId ? { threadId: body.data.threadId } : {}),
              ...(rootMessage ? { rootMessageId: rootMessage.id } : {}),
            },
          };

          try {
            const persistResult = await persistNexaosIntegrationResources({
              agentRuns: [nextRun],
              auditEvents: [auditEvent, messageResult.auditEvent],
              batchId: `resource-batch-agenthub-webhook-${compactSignalHubContractId(body.id)}`,
              idempotencyKey: `resource-batch:agenthub-webhook:${workspaceId}:${body.id}`,
              messages: [messageResult.message],
              operation: '接收 AgentHub 对话回复 webhook',
              repository: resourceRepository,
              startedAt: occurredAt,
              workspaceId,
            });
            const updatedSnapshot =
              persistResult.idempotentReplay
                ? snapshot
                : {
                    ...snapshot,
                    agentRuntimeRuns: [
                      nextRun,
                      ...snapshot.agentRuntimeRuns.filter((run) => run.id !== nextRun.id),
                    ],
                    channelMessages: [
                      messageResult.message,
                      ...snapshot.channelMessages.filter((message) => message.id !== messageResult.message.id),
                    ],
                    auditEvents: [messageResult.auditEvent, auditEvent].reduce(
                      (events, event) => pushAuditEvent(events, event),
                      snapshot.auditEvents,
                    ),
                  };

            return jsonResponse({
              event: body.event,
              received: true,
              receipt: persistResult.receipt,
              snapshot: updatedSnapshot,
              status,
              workspaceId,
            });
          } catch (error) {
            if (error instanceof BackendResourceMutationBatchError) {
              await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

              return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
            }

            return jsonResponse(
              { error: error instanceof Error ? error.message : 'AgentHub reply webhook failed.' },
              400,
            );
          }
        }

        if (body.event === 'execution.status_changed') {
          const existingRun = findAgentRuntimeRunByExecutionId(snapshot.agentRuntimeRuns, body.data.executionId);
          const channelId = readOptionalString(body.data.channelId) ?? existingRun?.channelId;
          const channel = channelId ? snapshot.channels.find((candidate) => candidate.id === channelId) : undefined;
          const messageResult =
            channel
              ? createBackendChannelMessage({
                  actor: resolveChannelWebhookActor({
                    agentId: body.data.agentId,
                    channelId: channel.id,
                    fallbackName: 'AgentHub',
                    fallbackRole: '外部 Agent',
                    snapshot,
                  }),
                  channel,
                  content: buildAgentHubExecutionMessageContent(body),
                  kind: 'ai_insight',
                  messageId: `message-agenthub-${compactSignalHubContractId(body.id)}`,
                  now: occurredAt,
                  sourceRefs: uniqueStrings([
                    `agenthub:event:${body.id}`,
                    `agenthub:execution:${body.data.executionId}`,
                    ...(Array.isArray(body.data.output?.citations)
                      ? body.data.output.citations.filter((item): item is string => typeof item === 'string')
                      : []),
                  ]),
                  workflowActions: buildAgentHubExecutionWorkflowActions(body),
                })
              : undefined;
          const nextRun: AgentRuntimeRun = existingRun
            ? {
                ...existingRun,
                actor: existingRun.actor || body.data.agentId,
                approvalStatus:
                  body.data.status === 'paused_for_human'
                    ? 'pending'
                    : existingRun.approvalStatus === 'pending'
                      ? 'approved'
                      : existingRun.approvalStatus,
                ...(channelId ? { channelId } : {}),
                ...(body.data.status === 'failed' ? { error: readOptionalString(body.data.output?.text) } : {}),
                ...(body.data.output?.text ? { outputSummary: body.data.output.text } : {}),
                ...(body.data.status === 'completed' || body.data.status === 'failed' ? { completedAt: occurredAt } : {}),
                outputRefs: uniqueStrings([
                  ...existingRun.outputRefs,
                  ...(messageResult ? [messageResult.message.id] : []),
                ]),
                status: toAgentHubRunStatus(body.data.status),
              }
            : {
                id: `agent-run-agenthub-${compactSignalHubContractId(body.data.executionId)}`,
                taskKind: 'discussion_intervention',
                actor: body.data.agentId,
                status: toAgentHubRunStatus(body.data.status),
                startedAt: occurredAt,
                ...(body.data.status === 'completed' || body.data.status === 'failed' ? { completedAt: occurredAt } : {}),
                ...(channelId ? { channelId } : {}),
                inputRefs: [`agenthub-execution:${body.data.executionId}`],
                outputRefs: messageResult ? [messageResult.message.id] : [],
                ...(body.data.output?.text ? { outputSummary: body.data.output.text } : {}),
                riskLevel: 'L1',
                approvalStatus: body.data.status === 'paused_for_human' ? 'pending' : 'not_required',
                ...(body.data.status === 'failed' ? { error: readOptionalString(body.data.output?.text) } : {}),
              };
          const auditEvent: AuditEvent = {
            id: `audit-agenthub-webhook-${compactSignalHubContractId(body.id)}`,
            action: 'agent.invoked',
            actor: 'AgentHub',
            targetId: body.data.executionId,
            targetType: 'AgentInvocation',
            ...(channelId ? { channelId } : {}),
            createdAt: occurredAt,
            sourceRefs: uniqueStrings([
              `agenthub:event:${body.id}`,
              `agenthub:execution:${body.data.executionId}`,
            ]),
            summary: `接收 AgentHub 执行状态回调：${body.data.status}`,
            metadata: {
              agentId: body.data.agentId,
              orgId: body.data.orgId,
              status: body.data.status,
              workspaceId,
            },
          };
          try {
            const persistResult = await persistNexaosIntegrationResources({
              agentRuns: [nextRun],
              auditEvents: messageResult ? [auditEvent, messageResult.auditEvent] : [auditEvent],
              batchId: `resource-batch-agenthub-webhook-${compactSignalHubContractId(body.id)}`,
              idempotencyKey: `resource-batch:agenthub-webhook:${workspaceId}:${body.id}`,
              ...(messageResult ? { messages: [messageResult.message] } : {}),
              operation: '接收 AgentHub webhook',
              repository: resourceRepository,
              startedAt: occurredAt,
              workspaceId,
            });
            const updatedSnapshot =
              persistResult.idempotentReplay
                ? snapshot
                : {
                    ...snapshot,
                    agentRuntimeRuns: [
                      nextRun,
                      ...snapshot.agentRuntimeRuns.filter((run) => run.id !== nextRun.id),
                    ],
                    ...(messageResult
                      ? {
                          channelMessages: [
                            messageResult.message,
                            ...snapshot.channelMessages.filter((message) => message.id !== messageResult.message.id),
                          ],
                        }
                      : {}),
                    auditEvents: (messageResult ? [messageResult.auditEvent, auditEvent] : [auditEvent]).reduce(
                      (events, event) => pushAuditEvent(events, event),
                      snapshot.auditEvents,
                    ),
                  };

            return jsonResponse({
              event: body.event,
              received: true,
              receipt: persistResult.receipt,
              snapshot: updatedSnapshot,
              status: body.data.status,
              workspaceId,
            });
          } catch (error) {
            if (error instanceof BackendResourceMutationBatchError) {
              await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

              return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
            }

            return jsonResponse(
              { error: error instanceof Error ? error.message : 'AgentHub execution webhook failed.' },
              400,
            );
          }
        }

        const workspaceChannel = snapshot.channels[0];
        const messageResult = workspaceChannel
          ? createBackendChannelMessage({
              actor: resolveChannelWebhookActor({
                channelId: workspaceChannel.id,
                fallbackName: 'AgentHub',
                fallbackRole: '演化信号',
                snapshot,
              }),
              channel: workspaceChannel,
              content: buildEvolutionSignalMessageContent(body),
              kind: 'summary_card',
              messageId: `message-agenthub-evolution-${compactSignalHubContractId(body.id)}`,
              now: occurredAt,
              sourceRefs: [`agenthub:event:${body.id}`],
            })
          : undefined;
        const evolutionAuditEvent: AuditEvent = {
          id: `audit-agenthub-evolution-${compactSignalHubContractId(body.id)}`,
          action: 'agent.evolution_signal.sent',
          actor: 'AgentHub',
          targetId: body.id,
          targetType: 'AgentEvolutionSignal',
          ...(workspaceChannel ? { channelId: workspaceChannel.id } : {}),
          createdAt: occurredAt,
          sourceRefs: [`agenthub:event:${body.id}`],
          summary: `接收 AgentHub 演化信号：${body.data.period}`,
          metadata: {
            insightCount: Array.isArray(body.data.insights) ? body.data.insights.length : 0,
            orgId: body.data.orgId,
            workspaceId,
          },
        };

        try {
          const persistResult = await persistNexaosIntegrationResources({
            auditEvents: messageResult ? [evolutionAuditEvent, messageResult.auditEvent] : [evolutionAuditEvent],
            batchId: `resource-batch-agenthub-evolution-${compactSignalHubContractId(body.id)}`,
            idempotencyKey: `resource-batch:agenthub-evolution:${workspaceId}:${body.id}`,
            ...(messageResult ? { messages: [messageResult.message] } : {}),
            operation: '接收 AgentHub 演化信号',
            repository: resourceRepository,
            startedAt: occurredAt,
            workspaceId,
          });
          const updatedSnapshot =
            persistResult.idempotentReplay
              ? snapshot
              : {
                  ...snapshot,
                  ...(messageResult
                    ? {
                        channelMessages: [
                          messageResult.message,
                          ...snapshot.channelMessages.filter((message) => message.id !== messageResult.message.id),
                        ],
                      }
                    : {}),
                  auditEvents: (messageResult ? [messageResult.auditEvent, evolutionAuditEvent] : [evolutionAuditEvent]).reduce(
                    (events, event) => pushAuditEvent(events, event),
                    snapshot.auditEvents,
                  ),
                };

          return jsonResponse({
            event: body.event,
            received: true,
            receipt: persistResult.receipt,
            snapshot: updatedSnapshot,
            workspaceId,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse(
            { error: error instanceof Error ? error.message : 'AgentHub evolution signal webhook failed.' },
            400,
          );
        }
      }

      if (pathname === '/api/webhooks/github' && request.method === 'POST') {
        const rawBody = await request.text();
        if (githubWebhookSecret) {
          const verification = verifyRawWebhookSignature({
            body: rawBody,
            prefix: 'sha256=',
            secret: githubWebhookSecret,
            signatureHeader: request.headers.get('x-hub-signature-256'),
          });

          if (!verification.ok) {
            return jsonResponse(
              {
                error: verification.errorMessage,
                errorCode: verification.errorCode,
              },
              401,
            );
          }
        }

        const body = parseJsonBodyText<unknown>(rawBody);
        if (!isRecord(body)) {
          return jsonResponse({ error: 'A valid GitHub webhook payload is required.' }, 400);
        }

        const envelope = resolveWebhookEnvelope(request, body);
        const eventName = readOptionalString(request.headers.get('x-github-event')) ?? readOptionalString(envelope.body.event);
        if (!eventName) {
          return jsonResponse({ error: 'GitHub webhook event name is required.' }, 400);
        }

        if (!envelope.channelId) {
          return jsonResponse({ error: 'GitHub webhook routing requires channelId.' }, 400);
        }

        const trigger = mapGitHubWebhookToExecutionTrigger({
          channelId: envelope.channelId,
          deliveryId: readOptionalString(request.headers.get('x-github-delivery')) ?? readOptionalString(envelope.body.deliveryId),
          eventName,
          payload: envelope.payload,
          workspaceId: envelope.workspaceId,
        });
        if (!trigger) {
          return jsonResponse({
            event: eventName,
            ignored: true,
            received: true,
          });
        }

        const dispatchResult = await dispatchExternalExecutionTrigger({
          fallbackActor: 'github-webhook',
          trigger,
        });
        if ('error' in dispatchResult) {
          return jsonResponse(
            {
              error: dispatchResult.error,
              ...('agentRun' in dispatchResult ? { agentRun: dispatchResult.agentRun } : {}),
              ...('outboxItem' in dispatchResult ? { outboxItem: dispatchResult.outboxItem } : {}),
              ...('receipt' in dispatchResult ? { receipt: dispatchResult.receipt } : {}),
              ...('responseBody' in dispatchResult ? { responseBody: dispatchResult.responseBody } : {}),
              ...('retryable' in dispatchResult ? { retryable: dispatchResult.retryable } : {}),
              ...('workspaceId' in dispatchResult ? { workspaceId: dispatchResult.workspaceId } : {}),
            },
            502,
          );
        }

        return jsonResponse({
          event: eventName,
          received: true,
          trigger,
          ...dispatchResult,
        });
      }

      if (pathname === '/api/webhooks/jira' && request.method === 'POST') {
        const rawBody = await request.text();
        const configuredJiraWebhookSecret = options.jiraConnector?.webhookSecret?.trim();
        const jiraSignatureHeader =
          request.headers.get('x-jira-signature') ?? request.headers.get(knowledgeCallbackSignatureHeader);
        if (configuredJiraWebhookSecret) {
          const verification = verifyRawWebhookSignature({
            body: rawBody,
            ...(jiraSignatureHeader?.includes('sha256=') ? { prefix: 'sha256=' } : {}),
            secret: configuredJiraWebhookSecret,
            signatureHeader: jiraSignatureHeader,
          });

          if (!verification.ok) {
            return jsonResponse(
              {
                error: verification.errorMessage,
                errorCode: verification.errorCode,
              },
              401,
            );
          }
        }

        const body = parseJsonBodyText<unknown>(rawBody);
        if (!isRecord(body)) {
          return jsonResponse({ error: 'A valid Jira webhook payload is required.' }, 400);
        }

        const envelope = resolveWebhookEnvelope(request, body);
        if (!envelope.channelId) {
          return jsonResponse({ error: 'Jira webhook routing requires channelId.' }, 400);
        }

        const trigger = mapJiraWebhookToExecutionTrigger({
          channelId: envelope.channelId,
          payload: envelope.payload,
          workspaceId: envelope.workspaceId,
        });
        if (!trigger) {
          return jsonResponse({
            ignored: true,
            received: true,
          });
        }

        const dispatchResult = await dispatchExternalExecutionTrigger({
          fallbackActor: 'jira-webhook',
          trigger,
        });
        if ('error' in dispatchResult) {
          return jsonResponse(
            {
              error: dispatchResult.error,
              ...('agentRun' in dispatchResult ? { agentRun: dispatchResult.agentRun } : {}),
              ...('outboxItem' in dispatchResult ? { outboxItem: dispatchResult.outboxItem } : {}),
              ...('receipt' in dispatchResult ? { receipt: dispatchResult.receipt } : {}),
              ...('responseBody' in dispatchResult ? { responseBody: dispatchResult.responseBody } : {}),
              ...('retryable' in dispatchResult ? { retryable: dispatchResult.retryable } : {}),
              ...('workspaceId' in dispatchResult ? { workspaceId: dispatchResult.workspaceId } : {}),
            },
            502,
          );
        }

        return jsonResponse({
          received: true,
          trigger,
          ...dispatchResult,
        });
      }

      const jiraIssueWebhookMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/connectors\/jira\/webhooks\/issues$/,
      );
      if (jiraIssueWebhookMatch && request.method === 'POST') {
        const rawBody = await request.text();
        const jiraWebhookSharedSecret = await resolveJiraWebhookSharedSecret(jiraIssueWebhookMatch[1]);
        if (jiraWebhookSharedSecret) {
          const verification = verifyKnowledgeCallbackSignature({
            body: rawBody,
            now,
            secret: jiraWebhookSharedSecret,
            signatureHeader: request.headers.get(knowledgeCallbackSignatureHeader),
            timestamp: request.headers.get(knowledgeCallbackTimestampHeader) ?? '',
          });

          if (!verification.ok) {
            return jsonResponse(
              {
                error: verification.errorMessage,
                errorCode: verification.errorCode,
              },
              401,
            );
          }
        }

        const body = parseJsonBodyText<Record<string, unknown>>(rawBody);
        const projectPackageId = isRecord(body) && typeof body.projectPackageId === 'string'
          ? body.projectPackageId
          : undefined;

        if (!projectPackageId) {
          return jsonResponse({ error: 'Jira webhook relay requires projectPackageId.' }, 400);
        }

        const callback = mapJiraIssueWebhookToProjectManagementStatusCallback({
          externalProjectId: isRecord(body) && typeof body.externalProjectId === 'string' ? body.externalProjectId : undefined,
          occurredAt: now(),
          payload: isRecord(body) && 'payload' in body ? body.payload : body,
          projectPackageId,
          sourceIdField: isRecord(body) && typeof body.sourceIdField === 'string' ? body.sourceIdField : undefined,
        });

        if (!callback) {
          return jsonResponse({ error: 'A valid Jira issue webhook payload is required.' }, 400);
        }

        return handleProjectManagementStatusCallback({
          body: {
            ...(isRecord(body) ? body : {}),
            callback,
          },
          callback,
          request,
          workspaceId: jiraIssueWebhookMatch[1],
        });
      }

      const jiraStatusPollingRunMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/connectors\/jira\/status-polling-runs$/,
      );
      if (jiraStatusPollingRunMatch && request.method === 'POST') {
        const rawBody = await request.text();
        if (projectManagementCallbackSharedSecret) {
          const verification = verifyKnowledgeCallbackSignature({
            body: rawBody,
            now,
            secret: projectManagementCallbackSharedSecret,
            signatureHeader: request.headers.get(knowledgeCallbackSignatureHeader),
            timestamp: request.headers.get(knowledgeCallbackTimestampHeader) ?? '',
          });

          if (!verification.ok) {
            return jsonResponse(
              {
                error: verification.errorMessage,
                errorCode: verification.errorCode,
              },
              401,
            );
          }
        }

        const body = parseJsonBodyText<Record<string, unknown>>(rawBody);
        const projectPackageId = isRecord(body) && typeof body.projectPackageId === 'string'
          ? body.projectPackageId
          : undefined;
        const lastSyncAt = isRecord(body) && typeof body.lastSyncAt === 'string' ? body.lastSyncAt : undefined;
        const nextSyncAt = isRecord(body) && typeof body.nextSyncAt === 'string' ? body.nextSyncAt : undefined;
        const callbackCount = isRecord(body) && typeof body.callbackCount === 'number' ? body.callbackCount : undefined;
        const succeededCount = isRecord(body) && typeof body.succeededCount === 'number' ? body.succeededCount : undefined;
        const failedCount = isRecord(body) && typeof body.failedCount === 'number' ? body.failedCount : undefined;

        if (
          !projectPackageId ||
          !lastSyncAt ||
          !nextSyncAt ||
          callbackCount === undefined ||
          succeededCount === undefined ||
          failedCount === undefined
        ) {
          return jsonResponse(
            {
              error:
                'Jira status polling run requires projectPackageId, lastSyncAt, nextSyncAt, callbackCount, succeededCount, and failedCount.',
            },
            400,
          );
        }

        const workspaceId = jiraStatusPollingRunMatch[1];
        const externalProjectId = isRecord(body) && typeof body.externalProjectId === 'string'
          ? body.externalProjectId
          : undefined;
        const receivedAt = request.headers.get(knowledgeCallbackTimestampHeader) ?? now();
        const idempotencyKey =
          request.headers.get('idempotency-key') ??
          `jira-status-polling:${workspaceId}:${projectPackageId}:${lastSyncAt}:${nextSyncAt}:${receivedAt}`;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'connector.sync_callback',
          body,
          idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: 'jira-status-polling',
            type: 'connector',
          },
          sourceRefs: [
            `project-package:${projectPackageId}`,
            ...(externalProjectId ? [`external-project:${externalProjectId}`] : []),
          ],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const actor = resolveCommandActor({
          authorization,
          body,
          fallback: 'jira-polling-worker',
          options,
          request,
        });
        const auditEvent: AuditEvent = {
          action: 'project_management.status_polling_run',
          actor,
          createdAt: now(),
          id: `audit-${compactResourceBatchId(idempotencyKey)}`,
          metadata: {
            callbackCount,
            ...(externalProjectId ? { externalProjectId } : {}),
            failedCount,
            idempotencyKey,
            lastSyncAt,
            nextSyncAt,
            projectPackageId,
            succeededCount,
          },
          summary: `Jira status polling checked ${callbackCount} issue updates for ${projectPackageId}.`,
          targetId: `jira-status-polling:${projectPackageId}`,
          targetType: 'connector',
        };

        await resourceRepository.upsert(workspaceId, 'audit_events', auditEvent);

        return jsonResponse({
          auditEvent,
        });
      }

      const projectManagementStatusCallbackMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/commands\/project-management-status-callback$/,
      );
      if (projectManagementStatusCallbackMatch && request.method === 'POST') {
        const rawBody = await request.text();
        if (projectManagementCallbackSharedSecret) {
          const verification = verifyKnowledgeCallbackSignature({
            body: rawBody,
            now,
            secret: projectManagementCallbackSharedSecret,
            signatureHeader: request.headers.get(knowledgeCallbackSignatureHeader),
            timestamp: request.headers.get(knowledgeCallbackTimestampHeader) ?? '',
          });

          if (!verification.ok) {
            return jsonResponse(
              {
                error: verification.errorMessage,
                errorCode: verification.errorCode,
              },
              401,
            );
          }
        }

        const body = parseJsonBodyText<{
          actor?: string;
          actorType?: unknown;
          callback?: unknown;
        } & Record<string, unknown>>(rawBody);
        const callbackCandidate = isProjectManagementStatusCallback(body?.callback)
          ? body.callback
          : isProjectManagementStatusCallback(body)
            ? body
            : undefined;

        if (!callbackCandidate) {
          return jsonResponse({ error: 'A valid project management status callback is required.' }, 400);
        }

        const callback = callbackCandidate;
        const workspaceId = projectManagementStatusCallbackMatch[1];

        return handleProjectManagementStatusCallback({
          body: {
            ...(isRecord(body) ? body : {}),
            callback,
          },
          callback,
          request,
          workspaceId,
        });
      }

      const actionDecisionMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/commands\/action-decision$/);
      if (actionDecisionMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actionId?: string;
          actor?: string;
          channelId?: string;
          decision?: unknown;
        }>(request);

        if (!body?.actionId || !isActionDecision(body.decision)) {
          return jsonResponse({ error: 'actionId and a valid decision are required.' }, 400);
        }

        const workspaceId = actionDecisionMatch[1];
        const snapshot = await loadActionDecisionSnapshot(resourceRepository, store, workspaceId);
        const action = snapshot.actions.find((item) => item.id === body.actionId);

        if (!action) {
          return jsonResponse({ error: `Action ${body.actionId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'approval.decide',
          body,
          idempotencyKey: `action-decision:${body.actionId}:${body.decision}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: action.id,
            type: 'approval',
          },
          sourceRefs: [`action:${action.id}`, ...(body.channelId ? [`channel:${body.channelId}`] : [])],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const actor =
          options.enterpriseAccess && authorization?.decision.allowed
            ? authorization.decision.actorId
            : body.actor ?? 'channel-admin';

        if (!options.enterpriseAccess) {
          const governanceDecision = evaluateGovernanceEnforcement({
            operation: 'high_risk_action_decision',
            actor,
            riskLevel: action.riskLevel,
            channelMembers: snapshot.channelMembers,
          });

          if (!governanceDecision.allowed) {
            return governanceForbiddenResponse(governanceDecision);
          }
        }

        const result = applyActionDecision({
          action,
          actions: snapshot.actions,
          actor,
          channelId: body.channelId,
          decision: body.decision,
        });

        try {
          const receipt = await persistActionDecisionResources({
            actionId: body.actionId,
            decision: body.decision,
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(result.patch);
          const updatedSnapshot = {
            ...snapshot,
            ...snapshotPatch,
            workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, result.outboxItems),
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Action decision failed.' }, 400);
        }
      }

      const validationExperimentActionQueueMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/commands\/validation-experiment-action-queue$/,
      );
      if (validationExperimentActionQueueMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actor?: string;
          card?: unknown;
          ideaId?: string;
        }>(request);

        if (!body?.ideaId || !isValidationExperimentCard(body.card)) {
          return jsonResponse({ error: 'ideaId and a valid validation experiment card are required.' }, 400);
        }

        const workspaceId = validationExperimentActionQueueMatch[1];
        const snapshot = await loadValidationExperimentActionQueueSnapshot(resourceRepository, store, workspaceId);
        const idea = snapshot.ideas.find((item) => item.id === body.ideaId);

        if (!idea) {
          return jsonResponse({ error: `Idea ${body.ideaId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'idea.write',
          body,
          idempotencyKey: `validation-experiment-action-queue:${body.ideaId}:${body.card.id}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId: idea.sourceChannelId,
            id: idea.id,
            type: 'idea',
          },
          sourceRefs: [
            `idea:${idea.id}`,
            `validation-experiment:${body.card.id}`,
            ...(body.card.dossierId ? [`validation-dossier:${body.card.dossierId}`] : []),
          ],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const commandNow = now();
        const result = applyValidationExperimentActionQueue({
          actions: snapshot.actions,
          actor: body.actor ?? idea.ownerName ?? '产品负责人',
          card: body.card,
          idea,
          now: commandNow,
        });
        const actionId = `action-${body.card.id}`;

        if (result.idempotentReplay) {
          const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(
            resourceRepository,
            workspaceId,
            toValidationExperimentActionResourceBatchIdempotencyKey(workspaceId, actionId),
          );
          const receipt = existingReceipt
            ? await recordResourceMutationReceiptReplay({
                batchId: `${existingReceipt.id}-replay-${compactResourceBatchId(commandNow)}`,
                now: commandNow,
                receipt: existingReceipt,
                repository: resourceRepository,
                workspaceId,
              })
            : undefined;

          return jsonResponse({
            snapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            idempotentReplay: true,
            outboxItems: result.outboxItems,
            receipt,
          });
        }

        try {
          const receipt = await persistValidationExperimentActionQueueResources({
            actionId,
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(result.patch);
          const updatedSnapshot = {
            ...snapshot,
            ...snapshotPatch,
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            idempotentReplay: result.idempotentReplay,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Validation experiment action queue failed.' }, 400);
        }
      }

      const researchPlaybookTaskActionQueueMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/commands\/research-playbook-task-action-queue$/,
      );
      if (researchPlaybookTaskActionQueueMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actor?: string;
          ideaId?: string;
          task?: unknown;
        }>(request);

        if (!body?.ideaId || !isResearchPlaybookTask(body.task)) {
          return jsonResponse({ error: 'ideaId and a valid research playbook task are required.' }, 400);
        }

        const workspaceId = researchPlaybookTaskActionQueueMatch[1];
        const snapshot = await loadValidationExperimentActionQueueSnapshot(resourceRepository, store, workspaceId);
        const idea = snapshot.ideas.find((item) => item.id === body.ideaId);

        if (!idea) {
          return jsonResponse({ error: `Idea ${body.ideaId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'idea.write',
          body,
          idempotencyKey: `research-playbook-task-action-queue:${body.ideaId}:${body.task.id}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId: idea.sourceChannelId,
            id: idea.id,
            type: 'idea',
          },
          sourceRefs: [
            `idea:${idea.id}`,
            `research-playbook-task:${body.task.id}`,
            `research-playbook:${body.task.playbookId}`,
          ],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const commandNow = now();
        const result = applyResearchPlaybookTaskActionQueue({
          actions: snapshot.actions,
          actor: body.actor ?? body.task.ownerRole ?? idea.ownerName ?? 'AI 研究员',
          idea,
          now: commandNow,
          task: body.task,
        });
        const actionId = `action-${body.task.id}`;

        if (result.idempotentReplay) {
          const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(
            resourceRepository,
            workspaceId,
            toResearchPlaybookTaskActionResourceBatchIdempotencyKey(workspaceId, actionId),
          );
          const replayedOutboxItems = snapshot.workflowOutboxItems.filter((item) => item.sourceId === actionId);
          const receipt = existingReceipt
            ? await recordResourceMutationReceiptReplay({
                batchId: `${existingReceipt.id}-replay-${compactResourceBatchId(commandNow)}`,
                now: commandNow,
                receipt: existingReceipt,
                repository: resourceRepository,
                workspaceId,
              })
            : undefined;

          return jsonResponse({
            snapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            idempotentReplay: true,
            outboxItems: replayedOutboxItems,
            receipt,
          });
        }

        try {
          const receipt = await persistResearchPlaybookTaskActionQueueResources({
            actionId,
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(result.patch);
          const updatedSnapshot = {
            ...snapshot,
            ...snapshotPatch,
            workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, result.outboxItems),
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            idempotentReplay: result.idempotentReplay,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse(
            { error: error instanceof Error ? error.message : 'Research playbook task action queue failed.' },
            400,
          );
        }
      }

      const agentResearchArtifactAcceptanceMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/commands\/agent-research-artifact-acceptance$/,
      );
      if (agentResearchArtifactAcceptanceMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actor?: string;
          artifact?: unknown;
          ideaId?: string;
          runId?: string;
        }>(request);

        if (!body?.ideaId || !body.runId || !isAgentRuntimeResearchArtifact(body.artifact)) {
          return jsonResponse({ error: 'ideaId, runId and a valid Agent research artifact are required.' }, 400);
        }

        const workspaceId = agentResearchArtifactAcceptanceMatch[1];
        const snapshot = await loadIdeaResearchCompletionSnapshot(resourceRepository, store, workspaceId);
        const idea = snapshot.ideas.find((item) => item.id === body.ideaId);

        if (!idea) {
          return jsonResponse({ error: `Idea ${body.ideaId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'idea.write',
          body,
          idempotencyKey: `agent-research-artifact-acceptance:${body.ideaId}:${body.artifact.id}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId: idea.sourceChannelId,
            id: idea.id,
            type: 'idea',
          },
          sourceRefs: [
            `idea:${idea.id}`,
            `agent-runtime-run:${body.runId}`,
            `agent-research-artifact:${body.artifact.id}`,
          ],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const actor = body.actor ?? idea.ownerName ?? '产品负责人';
        const result = applyAgentResearchArtifactAcceptance({
          actor,
          artifact: body.artifact,
          idea,
          ideaRows: snapshot.ideas,
          runId: body.runId,
        });
        const commandNow = now();

        if (result.idempotentReplay) {
          const existingReceipt = await findResourceMutationReceiptByIdempotencyKey(
            resourceRepository,
            workspaceId,
            toAgentResearchArtifactAcceptanceResourceBatchIdempotencyKey(workspaceId, body.ideaId, body.artifact.id),
          );
          const receipt = existingReceipt
            ? await recordResourceMutationReceiptReplay({
                batchId: `${existingReceipt.id}-replay-${compactResourceBatchId(commandNow)}`,
                now: commandNow,
                receipt: existingReceipt,
                repository: resourceRepository,
                workspaceId,
              })
            : undefined;

          return jsonResponse({
            snapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            idempotentReplay: true,
            outboxItems: result.outboxItems,
            receipt,
          });
        }

        try {
          const receipt = await persistAgentResearchArtifactAcceptanceResources({
            artifactId: body.artifact.id,
            ideaId: body.ideaId,
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(result.patch);
          const updatedSnapshot = {
            ...snapshot,
            ...snapshotPatch,
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            idempotentReplay: result.idempotentReplay,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse(
            { error: error instanceof Error ? error.message : 'Agent research artifact acceptance failed.' },
            400,
          );
        }
      }

      const approvedActionIdeaPromotionMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/commands\/approved-action-idea-promotion$/,
      );
      if (approvedActionIdeaPromotionMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actionId?: string;
          actor?: string;
        }>(request);

        if (!body?.actionId) {
          return jsonResponse({ error: 'actionId is required.' }, 400);
        }

        const workspaceId = approvedActionIdeaPromotionMatch[1];
        const snapshot = await loadApprovedActionIdeaPromotionSnapshot(resourceRepository, store, workspaceId);
        const action = snapshot.actions.find((item) => item.id === body.actionId);
        const diffId = body.actionId.startsWith('action-') ? body.actionId.replace(/^action-/, '') : undefined;
        const diff = diffId ? snapshot.cognitiveDiffs.find((item) => item.id === diffId) : undefined;

        if (!action) {
          return jsonResponse({ error: `Action ${body.actionId} was not found.` }, 404);
        }

        if (!diff) {
          return jsonResponse({ error: `Daily Diff for ${body.actionId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'idea.promote',
          body,
          idempotencyKey: `approved-action-idea-promotion:${body.actionId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId: diff.channelId,
            id: diff.channelId,
            type: 'channel',
          },
          sourceRefs: [`action:${action.id}`, `cognitive-diff:${diff.id}`, `channel:${diff.channelId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const result = applyApprovedActionIdeaPromotion({
          action,
          actions: snapshot.actions,
          actor: body.actor ?? 'channel-admin',
          diff,
          ideaRows: snapshot.ideas,
          knowledgeCandidates: snapshot.knowledgeCandidates,
        });

        try {
          const receipt = await persistApprovedActionIdeaPromotionResources({
            actionId: body.actionId,
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(result.patch);
          const updatedSnapshot = {
            ...snapshot,
            ...snapshotPatch,
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            idempotentReplay: result.idempotentReplay,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Action Idea promotion failed.' }, 400);
        }
      }

      const ideaOwnerAssignmentMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/commands\/idea-owner-assignment$/,
      );
      if (ideaOwnerAssignmentMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actor?: string;
          ideaId?: string;
          ownerMemberId?: string;
        }>(request);

        if (!body?.ideaId || !body.ownerMemberId) {
          return jsonResponse({ error: 'ideaId and ownerMemberId are required.' }, 400);
        }

        const workspaceId = ideaOwnerAssignmentMatch[1];
        const snapshot = await loadIdeaOwnerAssignmentSnapshot(resourceRepository, store, workspaceId);
        const idea = snapshot.ideas.find((item) => item.id === body.ideaId);

        if (!idea) {
          return jsonResponse({ error: `Idea ${body.ideaId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'idea.assign_owner',
          body,
          idempotencyKey: `idea-owner-assignment:${body.ideaId}:${body.ownerMemberId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId: idea.sourceChannelId,
            id: idea.id,
            type: 'idea',
          },
          sourceRefs: [`idea:${idea.id}`, `channel:${idea.sourceChannelId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const actor = resolveGovernanceActor({
          authorization,
          body,
          fallback: 'channel-admin',
          options,
          request,
        });
        const governanceDecision = evaluateGovernanceEnforcement({
          operation: 'idea_owner_assignment',
          actor,
          channelId: idea.sourceChannelId,
          channelMembers: snapshot.channelMembers,
        });

        if (!governanceDecision.allowed) {
          return governanceForbiddenResponse(governanceDecision);
        }

        try {
          const result = applyIdeaOwnerAssignment({
            actor,
            channelMembers: snapshot.channelMembers,
            idea,
            ideaRows: snapshot.ideas,
            ownerMemberId: body.ownerMemberId,
          });
          const receipt = await persistIdeaOwnerAssignmentResources({
            ideaId: body.ideaId,
            ownerMemberId: body.ownerMemberId,
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(result.patch);
          const updatedSnapshot = {
            ...snapshot,
            ...snapshotPatch,
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            idempotentReplay: result.idempotentReplay,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Idea owner assignment failed.' }, 400);
        }
      }

      const channelKnowledgeReviewMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/commands\/channel-knowledge-packet-review$/,
      );
      if (channelKnowledgeReviewMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          channelId?: string;
          actor?: string;
          decision?: unknown;
        }>(request);

        if (!body?.channelId || !isActionDecision(body.decision)) {
          return jsonResponse({ error: 'channelId and a valid decision are required.' }, 400);
        }

        const workspaceId = channelKnowledgeReviewMatch[1];
        const snapshot = await loadChannelKnowledgePacketReviewSnapshot(resourceRepository, store, workspaceId);
        const context = buildChannelCommandContext(snapshot, body.channelId);

        if (!context) {
          return jsonResponse({ error: `Channel ${body.channelId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'knowledge.sync',
          body,
          idempotencyKey: `channel-knowledge-packet-review:${context.packet.id}:${body.decision}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId: body.channelId,
            id: body.channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${body.channelId}`, `channel-knowledge-packet:${context.packet.id}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const actor = resolveGovernanceActor({
          authorization,
          body,
          fallback: 'channel-admin',
          options,
          request,
        });
        const governanceDecision = evaluateGovernanceEnforcement({
          operation: 'channel_knowledge_packet_review',
          actor,
          channelId: body.channelId,
          channelMembers: snapshot.channelMembers,
        });

        if (!governanceDecision.allowed) {
          return governanceForbiddenResponse(governanceDecision);
        }

        const result = applyChannelKnowledgePacketReview({
          actor,
          channelKnowledgePacketStatuses: snapshot.channelKnowledgePacketStatuses,
          decision: body.decision,
          packet: context.packet,
        });

        try {
          const receipt = await persistChannelKnowledgePacketReviewResources({
            decision: body.decision,
            packet: context.packet,
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(result.patch);
          const updatedSnapshot = {
            ...snapshot,
            ...snapshotPatch,
            workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, result.outboxItems),
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse(
            { error: error instanceof Error ? error.message : 'Channel knowledge packet review failed.' },
            400,
          );
        }
      }

      const channelIdeaReviewMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/commands\/channel-idea-candidate-review$/,
      );
      if (channelIdeaReviewMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          channelId?: string;
          actor?: string;
          decision?: unknown;
        }>(request);

        if (!body?.channelId || !isIdeaCandidateDecision(body.decision)) {
          return jsonResponse({ error: 'channelId and a valid decision are required.' }, 400);
        }

        const workspaceId = channelIdeaReviewMatch[1];
        const snapshot = await loadChannelIdeaCandidateReviewSnapshot(resourceRepository, store, workspaceId);
        const context = buildChannelCommandContext(snapshot, body.channelId);

        if (!context) {
          return jsonResponse({ error: `Channel ${body.channelId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'idea.promote',
          body,
          idempotencyKey: `channel-idea-candidate-review:${context.candidate.id}:${body.decision}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId: body.channelId,
            id: body.channelId,
            type: 'channel',
          },
          sourceRefs: [`channel:${body.channelId}`, `channel-idea-candidate:${context.candidate.id}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const actor = resolveGovernanceActor({
          authorization,
          body,
          fallback: 'channel-admin',
          options,
          request,
        });
        const governanceDecision = evaluateGovernanceEnforcement({
          operation: 'channel_idea_candidate_review',
          actor,
          channelId: body.channelId,
          channelMembers: snapshot.channelMembers,
        });

        if (!governanceDecision.allowed) {
          return governanceForbiddenResponse(governanceDecision);
        }

        const result = applyChannelIdeaCandidateReview({
          actor,
          candidate: context.candidate,
          channelIdeaCandidateStatuses: snapshot.channelIdeaCandidateStatuses,
          decision: body.decision,
          ideaRows: snapshot.ideas,
          knowledgeCandidates: snapshot.knowledgeCandidates,
        });

        try {
          const receipt = await persistChannelIdeaCandidateReviewResources({
            candidateId: context.candidate.id,
            decision: body.decision,
            repository: resourceRepository,
            result,
            snapshot,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(result.patch);
          const updatedSnapshot = {
            ...snapshot,
            ...snapshotPatch,
            workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, result.outboxItems),
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({
            error: error instanceof Error ? error.message : 'Channel idea candidate review failed.',
          }, 400);
        }
      }

      const ideaResearchCompleteMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/commands\/idea-research-complete$/,
      );
      if (ideaResearchCompleteMatch && request.method === 'POST') {
        const body = await readJsonBody<{ ideaId?: string; actor?: string }>(request);

        if (!body?.ideaId) {
          return jsonResponse({ error: 'ideaId is required.' }, 400);
        }

        const workspaceId = ideaResearchCompleteMatch[1];
        const snapshot = await loadIdeaResearchCompletionSnapshot(resourceRepository, store, workspaceId);
        const idea = snapshot.ideas.find((item) => item.id === body.ideaId);

        if (!idea) {
          return jsonResponse({ error: `Idea ${body.ideaId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'idea.write',
          body,
          idempotencyKey: `idea-research-complete:${body.ideaId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            channelId: idea.sourceChannelId,
            id: idea.id,
            type: 'idea',
          },
          sourceRefs: [`idea:${idea.id}`, `channel:${idea.sourceChannelId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
        const result = applyIdeaResearchCompletion({
          actor: body.actor ?? '产品负责人',
          dossier,
          idea,
          ideaResearchDossierStatuses: snapshot.ideaResearchDossierStatuses,
          ideaRows: snapshot.ideas,
        });

        try {
          const receipt = await persistIdeaResearchCompletionResources({
            dossierId: dossier.id,
            ideaId: body.ideaId,
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(result.patch);
          const updatedSnapshot = {
            ...snapshot,
            ...snapshotPatch,
            workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, result.outboxItems),
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Idea research completion failed.' }, 400);
        }
      }

      const projectSubmitMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/commands\/project-submit$/);
      if (projectSubmitMatch && request.method === 'POST') {
        const body = await readJsonBody<{ ideaId?: string; actor?: string }>(request);

        if (!body?.ideaId) {
          return jsonResponse({ error: 'ideaId is required.' }, 400);
        }

        const workspaceId = projectSubmitMatch[1];
        const snapshot = await loadProjectPackageCommandSnapshot(resourceRepository, store, workspaceId);
        const idea = snapshot.ideas.find((item) => item.id === body.ideaId);
        const projectPackage = findIdeaProjectPackage(snapshot, body.ideaId);

        if (!idea || !projectPackage) {
          return jsonResponse({ error: `Idea ${body.ideaId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'project_package.write',
          body,
          idempotencyKey: `project-submit:${projectPackage.packageId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: projectPackage.packageId,
            type: 'project_package',
          },
          sourceRefs: [`idea:${idea.id}`, `channel:${idea.sourceChannelId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const result = applyProjectPackageSubmission({
          actor: body.actor ?? 'project-owner',
          idea,
          ideaRows: snapshot.ideas,
          projectPackage,
          projectStatuses: snapshot.projectStatuses,
          qualityGate: evaluateProjectQualityGate(idea),
        });

        try {
          const receipt = await persistProjectPackageCommandResources({
            command: 'submit',
            ideaId: body.ideaId,
            projectPackage,
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(result.patch);
          const updatedSnapshot = {
            ...snapshot,
            ...snapshotPatch,
            workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, result.outboxItems),
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Project submission failed.' }, 400);
        }
      }

      const projectApproveMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/commands\/project-approve$/);
      if (projectApproveMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          ideaId?: string;
          approvalToken?: string;
          actor?: string;
          targetSystem?: unknown;
        }>(request);

        if (!body?.ideaId) {
          return jsonResponse({ error: 'ideaId is required.' }, 400);
        }

        const workspaceId = projectApproveMatch[1];
        const snapshot = await loadProjectPackageCommandSnapshot(resourceRepository, store, workspaceId);
        const idea = snapshot.ideas.find((item) => item.id === body.ideaId);
        const projectPackage = findIdeaProjectPackage(snapshot, body.ideaId);

        if (!projectPackage || !idea) {
          return jsonResponse({ error: `Idea ${body.ideaId} was not found.` }, 404);
        }

        const targetSystem = isProjectManagementTargetSystem(body.targetSystem) ? body.targetSystem : 'generic';
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'project_package.approve',
          body,
          idempotencyKey: `project-approve:${projectPackage.packageId}:${targetSystem}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: projectPackage.packageId,
            type: 'project_package',
          },
          sourceRefs: [`idea:${idea.id}`, `channel:${idea.sourceChannelId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const actor =
          options.enterpriseAccess && authorization?.decision.allowed
            ? authorization.decision.actorId
            : body.actor ?? 'project-admin';
        const tokenVerification =
          !options.enterpriseAccess && body.approvalToken && !isPrivilegedProjectApprover(actor)
            ? verifyAdminApprovalToken(body.approvalToken, {
                actorId: actor,
                channelId: idea.sourceChannelId,
                now: now(),
                operation: 'project_approve',
                workspaceId,
              })
            : undefined;

        if (!options.enterpriseAccess && !isPrivilegedProjectApprover(actor) && !tokenVerification?.valid) {
          return jsonResponse(
            {
              error: 'Project approval requires project-admin or a valid channel admin approval token.',
              approvalTokenVerification: tokenVerification,
            },
            403,
          );
        }

        const result = applyProjectPackageApproval({
          actor,
          idea,
          ideaRows: snapshot.ideas,
          projectPackage,
          projectStatuses: snapshot.projectStatuses,
          targetSystem,
        });

        try {
          const receipt = await persistProjectPackageCommandResources({
            command: 'approve',
            ideaId: body.ideaId,
            projectPackage,
            repository: resourceRepository,
            result,
            targetSystem,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(result.patch);
          const updatedSnapshot = {
            ...snapshot,
            ...snapshotPatch,
            workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, result.outboxItems),
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Project approval failed.' }, 400);
        }
      }

      const workOrderTransitionMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/commands\/work-order-transition$/);
      if (workOrderTransitionMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          ideaId?: string;
          workOrderId?: string;
          transition?: unknown;
          actor?: string;
        }>(request);

        if (!body?.ideaId || !body.workOrderId || !isProductionWorkOrderTransition(body.transition)) {
          return jsonResponse({ error: 'ideaId, workOrderId, and a valid transition are required.' }, 400);
        }

        const workspaceId = workOrderTransitionMatch[1];
        const snapshot = await loadProductionWorkOrderTransitionSnapshot(resourceRepository, store, workspaceId);
        const workOrders = buildProjectWorkOrders(snapshot, body.ideaId);
        const projectPackage = findIdeaProjectPackage(snapshot, body.ideaId);

        if (!workOrders || !projectPackage) {
          return jsonResponse({ error: `Idea ${body.ideaId} was not found.` }, 404);
        }

        const workOrder = workOrders.find((item) => item.id === body.workOrderId);

        if (!workOrder) {
          return jsonResponse({ error: `Work order ${body.workOrderId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'project_package.write',
          body,
          idempotencyKey: `work-order-transition:${body.workOrderId}:${body.transition}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: projectPackage.packageId,
            type: 'project_package',
          },
          sourceRefs: [`idea:${body.ideaId}`, `production-work-order:${body.workOrderId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const result = applyProductionWorkOrderTransition({
          actor: resolveCommandActor({
            authorization,
            body,
            fallback: 'ai-worker',
            options,
            request,
          }),
          transition: body.transition,
          workOrder,
          workOrderOverrides: snapshot.workOrderOverrides,
        });

        try {
          const receipt = await persistProductionWorkOrderTransitionResources({
            repository: resourceRepository,
            result,
            transition: body.transition,
            workOrderId: body.workOrderId,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(result.patch);
          const updatedSnapshot = {
            ...snapshot,
            ...snapshotPatch,
            workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, result.outboxItems),
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Work order transition failed.' }, 400);
        }
      }

      const learningSyncMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/commands\/learning-sync$/);
      if (learningSyncMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          ideaId?: string;
          learningEntryId?: string;
          actor?: string;
        }>(request);

        if (!body?.ideaId || !body.learningEntryId) {
          return jsonResponse({ error: 'ideaId and learningEntryId are required.' }, 400);
        }

        const workspaceId = learningSyncMatch[1];
        const snapshot = await loadWorkOrderLearningSyncSnapshot(resourceRepository, store, workspaceId);
        const workOrders = buildProjectWorkOrders(snapshot, body.ideaId);

        if (!workOrders) {
          return jsonResponse({ error: `Idea ${body.ideaId} was not found.` }, 404);
        }

        const learningEntries = buildWorkOrderLearningEntries(workOrders).map(
          (item) => snapshot.learningEntryOverrides[item.id] ?? item,
        );
        const learningEntry = learningEntries.find((item) => item.id === body.learningEntryId);

        if (!learningEntry) {
          return jsonResponse({ error: `Learning entry ${body.learningEntryId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'knowledge.sync',
          body,
          idempotencyKey: `learning-sync:${body.learningEntryId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: `learning-sync:${learningEntry.id}`,
            type: 'knowledge_interaction',
          },
          sourceRefs: [`idea:${body.ideaId}`, `work-order-learning-entry:${learningEntry.id}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const result = applyWorkOrderLearningSync({
          actor: resolveCommandActor({
            authorization,
            body,
            fallback: 'knowledge-admin',
            options,
            request,
          }),
          learningEntry,
          learningEntryOverrides: snapshot.learningEntryOverrides,
        });

        try {
          const receipt = await persistWorkOrderLearningSyncResources({
            learningEntryId: body.learningEntryId,
            repository: resourceRepository,
            result,
            workspaceId,
          });
          const snapshotPatch = normalizeWorkflowPatchForSnapshot(result.patch);
          const updatedSnapshot = {
            ...snapshot,
            ...snapshotPatch,
            workflowOutboxItems: enqueueWorkflowOutboxItems(snapshot.workflowOutboxItems, result.outboxItems),
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Learning sync failed.' }, 400);
        }
      }

      const learningImpactMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/commands\/learning-impact$/);
      if (learningImpactMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          ideaId?: string;
          actor?: string;
          targetSystem?: unknown;
        }>(request);

        if (!body?.ideaId) {
          return jsonResponse({ error: 'ideaId is required.' }, 400);
        }

        const workspaceId = learningImpactMatch[1];
        const targetSystem = isProjectManagementTargetSystem(body.targetSystem) ? body.targetSystem : 'generic';
        const snapshot = await loadLearningImpactSnapshot(resourceRepository, store, workspaceId);
        const idea = snapshot.ideas.find((item) => item.id === body.ideaId);
        const opportunity =
          snapshot.opportunities.find((item) => item.relatedIdeaIds.includes(body.ideaId!)) ??
          snapshot.opportunities.find((item) => item.channelIds.includes(idea?.sourceChannelId ?? ''));

        if (!idea) {
          return jsonResponse({ error: `Idea ${body.ideaId} was not found.` }, 404);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'project_package.write',
          body,
          idempotencyKey: `learning-impact:${body.ideaId}:${targetSystem}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: buildProjectInitiationPackage(idea).packageId,
            type: 'project_package',
          },
          sourceRefs: [`idea:${idea.id}`, `channel:${idea.sourceChannelId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        try {
          const bundle = buildPostLaunchReviewBundle({
            ideaId: body.ideaId,
            snapshot,
            targetSystem,
          });
          const review = buildLearningLoopReview(bundle.projectPackage, bundle.pipeline, bundle.learningEntries, bundle.analysis);
          const result = applyLearningLoopImpact({
            actor: resolveCommandActor({
              authorization,
              body,
              fallback: 'review-admin',
              options,
              request,
            }),
            idea,
            ideaRows: snapshot.ideas,
            opportunity,
            opportunityRows: snapshot.opportunities,
            review,
            signalRows: snapshot.signals,
          });
          const receipt = await persistLearningImpactResources({
            repository: resourceRepository,
            result,
            reviewId: review.id,
            workspaceId,
          });
          const updatedSnapshot = {
            ...snapshot,
            auditEvents: pushAuditEvent(snapshot.auditEvents, result.auditEvent),
            ideas: result.patch.ideaRows,
            opportunities: result.patch.opportunityRows,
            signals: result.patch.signalRows,
          };

          return jsonResponse({
            snapshot: updatedSnapshot,
            auditEvent: result.auditEvent,
            effects: result.effects,
            outboxItems: result.outboxItems,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Learning impact failed.' }, 400);
        }
      }

      if (pathname === '/api/workflow-outbox' && request.method === 'GET') {
        const workspaceId = url.searchParams.get('workspaceId') ?? defaultWorkspaceId;
        const forbidden = await authorizeAuditReadEndpoint({
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resourceId: `workflow-outbox:${workspaceId}`,
          workspaceId,
        });

        if (forbidden) {
          return forbidden;
        }

        return jsonResponse(await resourceRepository.list(workspaceId, 'workflow_outbox_items'));
      }

      if (pathname === '/api/workflow-outbox/worker-runs' && request.method === 'GET') {
        const workspaceId = url.searchParams.get('workspaceId') ?? defaultWorkspaceId;
        const forbidden = await authorizeAuditReadEndpoint({
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resourceId: `workflow-outbox-worker-runs:${workspaceId}`,
          workspaceId,
        });

        if (forbidden) {
          return forbidden;
        }

        return jsonResponse(await resourceRepository.list(workspaceId, 'workflow_outbox_worker_runs'));
      }

      const workflowOutboxRetryMatch = pathname.match(/^\/api\/workflow-outbox\/([^/]+)\/retry$/);
      if (workflowOutboxRetryMatch && request.method === 'POST') {
        const itemId = decodeURIComponent(workflowOutboxRetryMatch[1]);
        const body = (await readJsonBody<{ reason?: string; triggeredBy?: string; workspaceId?: string }>(request)) ?? {};
        const workspaceId = getWorkspaceId(undefined, body);
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'operations.manage',
          body,
          idempotencyKey: `workflow-outbox-retry:${workspaceId}:${itemId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: `workflow-outbox:${workspaceId}`,
            type: 'operations',
          },
          sourceRefs: [`workspace:${workspaceId}`, `workflow-outbox:${itemId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const item = await resourceRepository.get(workspaceId, 'workflow_outbox_items', itemId);
        if (!item) {
          return jsonResponse({ error: `Workflow outbox item ${itemId} was not found.` }, 404);
        }

        const commandNow = now();
        const actor = resolveCommandActor({
          authorization,
          body,
          fallback: 'operations-admin',
          options,
          request,
        });
        const reason = body.reason?.trim() || 'manual replay requested by operations';
        const replayedItem = replayWorkflowOutboxItemForOperations({
          actor,
          item,
          now: commandNow,
          reason,
        });

        if (!replayedItem) {
          return jsonResponse(
            {
              error: `Workflow outbox item ${itemId} is not replayable from status ${item.status}.`,
              item,
            },
            409,
          );
        }

        const auditEvent: AuditEvent = {
          action: 'workflow_outbox.item_replayed',
          actor,
          createdAt: commandNow,
          id: `audit-workflow-outbox-replay-${compactResourceBatchId(itemId)}-${compactResourceBatchId(commandNow)}`,
          metadata: {
            previousStatus: item.status,
            reason,
            replayCount: replayedItem.replayCount,
            workspaceId,
          },
          summary: `Replayed workflow outbox item ${itemId} after ${item.status}.`,
          targetId: itemId,
          targetType: 'operations',
        };
        const snapshot = await store.getSnapshot(workspaceId);
        const restoredWorkflowRun = restoreChannelWorkflowRunForExternalReceiptReplay({
          item: replayedItem,
          snapshot,
        });
        const replayAuditEvent = restoredWorkflowRun
          ? {
              ...auditEvent,
              metadata: {
                ...auditEvent.metadata,
                restoredWorkflowRunId: restoredWorkflowRun.id,
                restoredWorkflowRunStatus: restoredWorkflowRun.status,
              },
            }
          : auditEvent;

        if (restoredWorkflowRun) {
          await store.putSnapshot(workspaceId, {
            ...snapshot,
            auditEvents: [
              replayAuditEvent,
              ...snapshot.auditEvents.filter((event) => event.id !== replayAuditEvent.id),
            ],
            channelWorkflowRuns: [
              restoredWorkflowRun,
              ...snapshot.channelWorkflowRuns.filter((candidate) => candidate.id !== restoredWorkflowRun.id),
            ],
            workflowOutboxItems: [
              replayedItem,
              ...snapshot.workflowOutboxItems.filter((candidate) => candidate.id !== replayedItem.id),
            ],
          });
        }

        await resourceRepository.upsert(workspaceId, 'workflow_outbox_items', replayedItem);
        await resourceRepository.upsert(workspaceId, 'audit_events', replayAuditEvent);

        return jsonResponse({
          auditEvent: replayAuditEvent,
          item: replayedItem,
          ...(restoredWorkflowRun ? { workflowRun: restoredWorkflowRun } : {}),
        });
      }

      if (pathname === '/api/connector-workers/runs' && request.method === 'GET') {
        const workspaceId = url.searchParams.get('workspaceId') ?? defaultWorkspaceId;
        const forbidden = await authorizeAuditReadEndpoint({
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resourceId: `connector-worker-runs:${workspaceId}`,
          workspaceId,
        });

        if (forbidden) {
          return forbidden;
        }

        return jsonResponse(await resourceRepository.list(workspaceId, 'connector_worker_runs'));
      }

      if (pathname === '/api/workflow-outbox/run-batch' && request.method === 'POST') {
        const body = await readJsonBody<{
          defaultOutcome?: WorkflowOutboxWorkerOutcome;
          outcomesByIdempotencyKey?: Record<string, WorkflowOutboxWorkerOutcome>;
          workspaceId?: string;
          triggeredBy?: string;
        }>(request) ?? {};
        const workspaceId = getWorkspaceId(undefined, body);
        const defaultOutcome =
          body.defaultOutcome === 'success' || body.defaultOutcome === 'fail' || body.defaultOutcome === 'block'
            ? body.defaultOutcome
            : undefined;
        const outcomesByIdempotencyKey =
          body.outcomesByIdempotencyKey && typeof body.outcomesByIdempotencyKey === 'object'
            ? Object.fromEntries(
                Object.entries(body.outcomesByIdempotencyKey).filter(
                  (entry): entry is [string, WorkflowOutboxWorkerOutcome] =>
                    entry[1] === 'success' || entry[1] === 'fail' || entry[1] === 'block',
                ),
              )
            : undefined;
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'operations.manage',
          body,
          idempotencyKey: `workflow-outbox-run-batch:${workspaceId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: `workflow-outbox:${workspaceId}`,
            type: 'operations',
          },
          sourceRefs: [`workspace:${workspaceId}`, 'workflow-outbox'],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const workflowOutboxItems = await resourceRepository.list(workspaceId, 'workflow_outbox_items');
        const result = runWorkflowOutboxWorkerBatch(workflowOutboxItems, {
          ...(defaultOutcome ? { defaultOutcome } : {}),
          now: now(),
          ...(outcomesByIdempotencyKey ? { outcomesByIdempotencyKey } : {}),
          triggeredBy: resolveCommandActor({
            authorization,
            body,
            fallback: 'backend-worker',
            options,
            request,
          }),
        });
        const batchId = `resource-batch-workflow-outbox-${result.run.id}-${workspaceId}`;
        const reliabilityRecords = result.items
          .filter((item) => item.status === 'dead_letter' && item.deadLetteredAt === result.run.completedAt)
          .map((item) =>
            buildWorkflowReliabilityRecord({
              createdAt: result.run.completedAt,
              idempotencyKey: `workflow-outbox-dead-letter:${workspaceId}:${item.id}`,
              kind: 'dead_letter',
              sourceRefs: [
                `workspace:${workspaceId}`,
                `workflow-outbox:${item.id}`,
                ...(item.sourceType === 'ChannelWorkflowRun' ? [`channel-workflow-run:${item.sourceId}`] : []),
              ],
              status: 'dead_lettered',
              updatedAt: result.run.completedAt,
              ...(item.sourceType === 'ChannelWorkflowRun' ? { workflowRunId: item.sourceId } : {}),
              ...(typeof item.payload.workflowDraftId === 'string' ? { workflowDraftId: item.payload.workflowDraftId } : {}),
              workspaceId,
            }),
          );

        try {
          const receipt = await runBackendResourceMutationBatch(buildResourceMutationApi(resourceRepository, workspaceId), {
            id: batchId,
            idempotencyKey: `resource-batch:workflow-outbox:${workspaceId}:${result.run.id}`,
            operation: '运行 workflow outbox 批次',
            startedAt: result.run.startedAt,
            steps: [
              ...result.items.map((item) =>
                createUpsertResourceMutationStep(
                  `upsert-workflow-outbox-item-${item.id}`,
                  'workflow_outbox_items',
                  item,
                  item.id,
                ),
              ),
              createUpsertResourceMutationStep(
                `upsert-workflow-outbox-worker-run-${result.run.id}`,
                'workflow_outbox_worker_runs',
                result.run,
                result.run.id,
              ),
            ],
          });

          await persistResourceMutationReceipt(resourceRepository, workspaceId, receipt);
          if (reliabilityRecords.length > 0) {
            const snapshot = await store.getSnapshot(workspaceId);
            const nextReliabilityRecords = reliabilityRecords.reduce(
              (records, record) => upsertWorkflowReliabilityRecord(records, record),
              snapshot.workflowReliabilityRecords,
            );

            await store.putSnapshot(workspaceId, {
              ...snapshot,
              workflowReliabilityRecords: nextReliabilityRecords,
            });
          }

          return jsonResponse({
            ...result,
            receipt,
            reliabilityRecords,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt, ...result }, 409);
          }

          return jsonResponse(
            { error: error instanceof Error ? error.message : 'Workflow outbox resource batch failed.', ...result },
            400,
          );
        }
      }

      if (pathname === '/api/backend-worker/cycles' && request.method === 'GET') {
        const workspaceId = url.searchParams.get('workspaceId') ?? defaultWorkspaceId;
        const forbidden = await authorizeAuditReadEndpoint({
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resourceId: `backend-worker-cycles:${workspaceId}`,
          workspaceId,
        });

        if (forbidden) {
          return forbidden;
        }

        return jsonResponse(await resourceRepository.list(workspaceId, 'backend_worker_cycles'));
      }

      if (pathname === '/api/backend-worker/run-cycle' && request.method === 'POST') {
        const body = await readJsonBody<{
          triggeredBy?: string;
          workspaceIds?: string[];
        }>(request);

        if (!isOptionalWorkspaceIdList(body?.workspaceIds)) {
          return jsonResponse({ error: 'workspaceIds must be an array of workspace ids when provided.' }, 400);
        }

        const targetWorkspaceIds = body?.workspaceIds?.length ? body.workspaceIds : [defaultWorkspaceId];
        let runAuthorization: EnterpriseBackendAuthorization;

        for (const workspaceId of targetWorkspaceIds) {
          const authorization = await authorizeEnterpriseRequestAction({
            action: 'operations.manage',
            body,
            idempotencyKey: `backend-worker-run-cycle:${workspaceId}`,
            now: now(),
            options,
            repository: resourceRepository,
            request,
            resource: {
              id: `backend-worker:${workspaceId}`,
              type: 'operations',
            },
            sourceRefs: [`workspace:${workspaceId}`, 'backend-worker'],
            workspaceId,
          });

          if (authorization) {
            await persistEnterpriseAuthorizationAuditEvent({
              authorization,
              repository: resourceRepository,
              workspaceId: authorization.decision.workspaceId,
            });
            if (!authorization.decision.allowed) {
              return enterpriseForbiddenResponse(authorization);
            }

            runAuthorization = authorization;
          }
        }

        return jsonResponse(
          await runCognitiveOsBackendWorkerCycle({
            store,
            resourceRepository,
            agentHub: {
              baseUrl: agentHubBaseUrl,
              fetchFn: agentHubFetchFn,
              serviceJwt: agentHubServiceJwt,
            },
            genericConnector: options.genericConnector,
            jiraConnector: options.jiraConnector,
            planeConnector: options.planeConnector,
            now,
            triggeredBy: resolveCommandActor({
              authorization: runAuthorization,
              body,
              fallback: 'backend-worker',
              options,
              request,
            }),
            workspaceIds: body?.workspaceIds,
          }),
        );
      }

      const documentAgentDraftMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/agent-chatgpt\/document-draft$/);
      if (documentAgentDraftMatch && request.method === 'POST') {
        const body = await readJsonBody<DocumentAgentDraftRequestBody>(request);
        const workspaceId = documentAgentDraftMatch[1];
        const contextBlocks = Array.isArray(body?.contextBlocks)
          ? body.contextBlocks
              .slice(0, 8)
              .map((block) => ({
                body: normalizeDocumentAgentText(block.body),
                title: normalizeDocumentAgentText(block.title, '无标题块'),
              }))
          : [];
        const normalizedBody: NormalizedDocumentAgentDraftBody = {
          businessContext: buildDocumentAgentBusinessContext(body?.businessContext),
          collaborators: normalizeDocumentAgentCollaborators(body?.collaborators),
          conversationMessages: normalizeDocumentAgentConversationMessages(body?.conversationMessages),
          contextBlocks,
          documentTitle: normalizeDocumentAgentText(body?.documentTitle),
          roleFocus: normalizeDocumentAgentText(body?.roleFocus),
          roleLabel: normalizeDocumentAgentText(body?.roleLabel),
          userPrompt: normalizeDocumentAgentText(body?.userPrompt),
        };

        if (!normalizedBody.documentTitle || !normalizedBody.roleFocus || !normalizedBody.roleLabel) {
          return jsonResponse({ error: 'Document title, role label, and role focus are required.' }, 400);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'operations.manage',
          body: normalizedBody,
          idempotencyKey: `agent-chatgpt-document-draft:${normalizedBody.roleLabel}:${normalizedBody.documentTitle}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: 'agent-chatgpt:document-draft',
            type: 'operations',
          },
          sourceRefs: [`workspace:${workspaceId}`, `document:${normalizedBody.documentTitle}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        return generateOpenAiDocumentAgentDraft({
          body: normalizedBody,
          options,
        });
      }

      const scenarioAdviceMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/agent-chatgpt\/scenario-advice$/);
      if (scenarioAdviceMatch && request.method === 'POST') {
        const body = await readJsonBody<ScenarioAdviceRequestBody>(request);
        const workspaceId = scenarioAdviceMatch[1];
        if (!isScenarioAdviceScenario(body?.scenario)) {
          return jsonResponse({ error: 'A valid scenario (strategy, feasibility, or iteration) is required.' }, 400);
        }

        const normalizedBody: NormalizedScenarioAdviceBody = {
          businessContext: buildDocumentAgentBusinessContext(body?.businessContext),
          contextSummary: normalizeDocumentAgentText(body?.contextSummary).slice(0, 600),
          items: normalizeScenarioAdviceItems(body?.items),
          scenario: body.scenario,
        };

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'operations.manage',
          body: normalizedBody,
          idempotencyKey: `agent-chatgpt-scenario-advice:${normalizedBody.scenario}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: 'agent-chatgpt:scenario-advice',
            type: 'operations',
          },
          sourceRefs: [`workspace:${workspaceId}`, `scenario:${normalizedBody.scenario}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        return generateOpenAiScenarioAdvice({
          body: normalizedBody,
          options,
        });
      }

      const agentRuntimeRunMatch = pathname.match(/^\/api\/workspaces\/([^/]+)\/agent-runtime\/run$/);
      if (agentRuntimeRunMatch && request.method === 'POST') {
        const body = await readJsonBody<{
          actor?: string;
          channelId?: string;
          ideaId?: string;
          kind?: unknown;
        }>(request);

        if (!isAgentRuntimeTaskKind(body?.kind)) {
          return jsonResponse({ error: 'A valid agent runtime kind is required.' }, 400);
        }

        const workspaceId = agentRuntimeRunMatch[1];
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'operations.manage',
          body,
          idempotencyKey: `agent-runtime:${body.kind}:${body.channelId ?? body.ideaId ?? workspaceId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: `agent-runtime:${body.kind}`,
            type: 'operations',
          },
          sourceRefs: [
            ...(body.channelId ? [`channel:${body.channelId}`] : []),
            ...(body.ideaId ? [`idea:${body.ideaId}`] : []),
          ],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const snapshot = await loadAgentRuntimeSnapshot(resourceRepository, store, workspaceId);

        try {
          const result = runCognitiveOsAgentRuntimeTask({
            actor: body?.actor,
            channelId: body?.channelId,
            ideaId: body?.ideaId,
            kind: body.kind,
            now: now(),
            requestedBy: options.enterpriseAccess
              ? resolveCommandActor({
                  authorization,
                  body,
                  fallback: 'agent-runtime-requester',
                  options,
                  request,
                })
              : undefined,
            snapshot,
          });
          const receipt = await persistAgentRuntimeResources({
            repository: resourceRepository,
            result,
            snapshot,
            workspaceId,
          });

          return jsonResponse({
            snapshot: result.snapshot,
            auditEvent: result.auditEvent,
            agentRun: result.agentRun,
            createdMessages: result.createdMessages,
            receipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Agent runtime task failed.' }, 400);
        }
      }

      if (pathname === '/api/connectors/plane/validate' && request.method === 'POST') {
        const body = await readJsonBody<Partial<PlaneProjectManagementAdapterConfig>>(request);
        const authorization = await authorizeConnectorEndpointRequest({
          action: 'connector.config_validate',
          body,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          targetSystem: 'plane',
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        return jsonResponse(
          await validatePlaneProjectManagementAdapterConfig({
            ...options.planeConnector,
            ...body,
            now,
          }),
        );
      }

      if (pathname === '/api/connectors/jira/validate' && request.method === 'POST') {
        const body = await readJsonBody<Partial<JiraProjectManagementAdapterConfig>>(request);
        const authorization = await authorizeConnectorEndpointRequest({
          action: 'connector.config_validate',
          body,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          targetSystem: 'jira',
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const materializedConfig = await materializeJiraProjectManagementAdapterConfig({
          config: {
            ...options.jiraConnector,
            ...body,
            now,
          },
          context: {
            actor: readEnterpriseRequestIdentity(request, body).actor,
            purpose: 'jira_connector_validate',
            tenantId: options.enterpriseAccess?.tenantId,
          },
          resolver: options.secretResolver,
        });

        return jsonResponse(await validateJiraProjectManagementAdapterConfig(materializedConfig.config));
      }

      if (pathname === '/api/connectors/generic/projects' && request.method === 'POST') {
        const body = await readJsonBody<ProjectManagementConnectorRequest>(request);

        if (!body) {
          return jsonResponse({ error: 'Connector request body is required.' }, 400);
        }

        const authorization = await authorizeConnectorEndpointRequest({
          action: 'connector.run',
          body,
          idempotencyKey: body.idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          sourceRefs: [`connector-request:${body.id}`],
          targetSystem: 'generic',
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const receipt = await runGenericProjectManagementAdapter(body, {
          ...options.genericConnector,
          now,
        });

        return jsonResponse(
          traceConnectorReceiptRequestIdentity({
            authorization,
            body,
            fallback: 'generic-connector-runner',
            options,
            receipt,
            request,
          }),
        );
      }

      if (pathname === '/api/connectors/plane/projects' && request.method === 'POST') {
        const body = await readJsonBody<ProjectManagementConnectorRequest>(request);

        if (!body) {
          return jsonResponse({ error: 'Connector request body is required.' }, 400);
        }

        const authorization = await authorizeConnectorEndpointRequest({
          action: 'connector.run',
          body,
          idempotencyKey: body.idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          sourceRefs: [`connector-request:${body.id}`],
          targetSystem: 'plane',
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const receipt = await runPlaneProjectManagementAdapter(body, {
          ...options.planeConnector,
          now,
        });

        return jsonResponse(
          traceConnectorReceiptRequestIdentity({
            authorization,
            body,
            fallback: 'plane-connector-runner',
            options,
            receipt,
            request,
          }),
        );
      }

      if (pathname === '/api/connectors/jira/projects' && request.method === 'POST') {
        const body = await readJsonBody<ProjectManagementConnectorRequest>(request);

        if (!body) {
          return jsonResponse({ error: 'Connector request body is required.' }, 400);
        }

        const authorization = await authorizeConnectorEndpointRequest({
          action: 'connector.run',
          body,
          idempotencyKey: body.idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          sourceRefs: [`connector-request:${body.id}`],
          targetSystem: 'jira',
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const materializedConfig = await materializeJiraProjectManagementAdapterConfig({
          config: {
            ...options.jiraConnector,
            now,
          },
          context: {
            actor: readEnterpriseRequestIdentity(request, body).actor,
            purpose: 'jira_connector_run',
            tenantId: options.enterpriseAccess?.tenantId,
          },
          resolver: options.secretResolver,
        });

        const receipt = await runJiraProjectManagementAdapter(body, materializedConfig.config);

        return jsonResponse(
          traceConnectorReceiptRequestIdentity({
            authorization,
            body,
            fallback: 'jira-connector-runner',
            options,
            receipt,
            request,
          }),
        );
      }

      const connectorRunMatch = pathname.match(/^\/api\/connector-jobs\/([^/]+)\/run$/);
      if (connectorRunMatch && request.method === 'POST') {
        const body = await readJsonBody<{ workspaceId?: string; actor?: string }>(request);
        const workspaceId = getWorkspaceId(undefined, body);
        const snapshot = await loadConnectorJobRunSnapshot(resourceRepository, store, workspaceId);
        const jobEntry = findConnectorJobEntry(snapshot.connectorJobs, connectorRunMatch[1]);

        if (!jobEntry) {
          return jsonResponse({ error: `Connector job ${connectorRunMatch[1]} was not found.` }, 404);
        }

        const [jobKey, job] = jobEntry;
        const connectorRequest = snapshot.connectorRequests[jobKey];

        if (!connectorRequest) {
          return jsonResponse({ error: `Connector request for ${job.id} was not found.` }, 404);
        }

        const authorization = await authorizeConnectorEndpointRequest({
          action: 'connector.run',
          body,
          idempotencyKey: connectorRequest.idempotencyKey,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          sourceRefs: [`connector-job:${job.id}`, `connector-request:${connectorRequest.id}`],
          targetSystem: connectorRequest.targetSystem,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const actor = resolveCommandActor({
          authorization,
          body,
          fallback: 'backend-connector-worker',
          options,
          request,
        });
        const receipt = await runProjectManagementConnectorRequest(connectorRequest, options, now, job.receipt);

        if (!receipt) {
          return jsonResponse({ error: `Connector ${connectorRequest.targetSystem} is not implemented yet.` }, 501);
        }

        const tracedReceipt = traceConnectorReceiptRequestIdentity({
          authorization,
          body,
          fallback: 'backend-connector-worker',
          options,
          receipt,
          request,
        });

        const result = applyConnectorJobResultToSnapshot({
          actor,
          job,
          jobKey,
          now: now(),
          receipt: tracedReceipt,
          snapshot,
        });

        try {
          const resourceReceipt = await persistConnectorJobRunResources({
            connectorReceipt: tracedReceipt,
            repository: resourceRepository,
            result,
            snapshot,
            workspaceId,
          });

          return jsonResponse({
            snapshot: result.snapshot,
            job: result.job,
            receipt: tracedReceipt,
            auditEvent: result.auditEvent,
            resourceReceipt,
          });
        } catch (error) {
          if (error instanceof BackendResourceMutationBatchError) {
            await persistResourceMutationReceipt(resourceRepository, workspaceId, error.receipt);

            return jsonResponse({ error: error.message, receipt: error.receipt }, 409);
          }

          return jsonResponse({ error: error instanceof Error ? error.message : 'Connector job run failed.' }, 400);
        }
      }

      const connectorRetryMatch = pathname.match(/^\/api\/connector-jobs\/([^/]+)\/retry$/);
      if (connectorRetryMatch && request.method === 'POST') {
        const jobId = decodeURIComponent(connectorRetryMatch[1]);
        const body = (await readJsonBody<{ reason?: string; triggeredBy?: string; workspaceId?: string }>(request)) ?? {};
        const workspaceId = getWorkspaceId(undefined, body);
        const authorization = await authorizeEnterpriseRequestAction({
          action: 'operations.manage',
          body,
          idempotencyKey: `connector-job-retry:${workspaceId}:${jobId}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: `connector-jobs:${workspaceId}`,
            type: 'operations',
          },
          sourceRefs: [`workspace:${workspaceId}`, `connector-job:${jobId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const job = await resourceRepository.get(workspaceId, 'connector_jobs', jobId);
        if (!job) {
          return jsonResponse({ error: `Connector job ${jobId} was not found.` }, 404);
        }

        const commandNow = now();
        const actor = resolveCommandActor({
          authorization,
          body,
          fallback: 'operations-admin',
          options,
          request,
        });
        const reason = body.reason?.trim() || 'manual connector replay requested by operations';
        const replayedJob = replayConnectorJobForOperations({
          actor,
          job,
          now: commandNow,
          reason,
        });

        if (!replayedJob) {
          return jsonResponse(
            {
              error: `Connector job ${jobId} is not replayable from status ${job.status}.`,
              job,
            },
            409,
          );
        }

        const auditEvent: AuditEvent = {
          action: 'connector.job_replayed',
          actor,
          createdAt: commandNow,
          id: `audit-connector-job-replay-${compactResourceBatchId(jobId)}-${compactResourceBatchId(commandNow)}`,
          metadata: {
            previousStatus: job.status,
            reason,
            replayCount: replayedJob.replayCount,
            targetSystem: job.targetSystem,
            workspaceId,
          },
          summary: `Replayed connector job ${jobId} after ${job.status}.`,
          targetId: jobId,
          targetType: 'ProjectManagementConnectorJob',
        };

        await resourceRepository.upsert(workspaceId, 'connector_jobs', replayedJob);
        await resourceRepository.upsert(workspaceId, 'audit_events', auditEvent);

        return jsonResponse({
          auditEvent,
          job: replayedJob,
        });
      }

      const connectorRemediationMatch = pathname.match(
        /^\/api\/workspaces\/([^/]+)\/connector-jobs\/([^/]+)\/remediation$/,
      );
      if (connectorRemediationMatch && request.method === 'POST') {
        const workspaceId = decodeURIComponent(connectorRemediationMatch[1]);
        const jobId = decodeURIComponent(connectorRemediationMatch[2]);
        const body =
          (await readJsonBody<{
            actor?: string;
            mode?: 'start' | 'resolve' | 'resolve_and_replay';
            reason?: string;
          }>(request)) ?? {};
        const mode = body.mode;

        if (mode !== 'start' && mode !== 'resolve' && mode !== 'resolve_and_replay') {
          return jsonResponse({ error: 'Connector remediation mode must be start, resolve, or resolve_and_replay.' }, 400);
        }

        const authorization = await authorizeEnterpriseRequestAction({
          action: 'operations.manage',
          body,
          idempotencyKey: `connector-remediation:${workspaceId}:${jobId}:${mode}`,
          now: now(),
          options,
          repository: resourceRepository,
          request,
          resource: {
            id: `connector-jobs:${workspaceId}`,
            type: 'operations',
          },
          sourceRefs: [`workspace:${workspaceId}`, `connector-job:${jobId}`],
          workspaceId,
        });

        if (authorization) {
          await persistEnterpriseAuthorizationAuditEvent({
            authorization,
            repository: resourceRepository,
            workspaceId: authorization.decision.workspaceId,
          });
          if (!authorization.decision.allowed) {
            return enterpriseForbiddenResponse(authorization);
          }
        }

        const job = await resourceRepository.get(workspaceId, 'connector_jobs', jobId);
        if (!job) {
          return jsonResponse({ error: `Connector job ${jobId} was not found.` }, 404);
        }

        const commandNow = now();
        const actor = resolveCommandActor({
          authorization,
          body,
          fallback: 'operations-admin',
          options,
          request,
        });
        const result = applyConnectorRemediationAction(job, {
          actor,
          mode,
          now: commandNow,
          reason: body.reason?.trim() || job.lastErrorMessage || job.lastErrorCode || 'connector remediation',
        });

        await resourceRepository.upsert(workspaceId, 'connector_remediation_records', result.record);
        await Promise.all(
          result.auditEvents.map((auditEvent) =>
            resourceRepository.upsert(workspaceId, 'audit_events', auditEvent),
          ),
        );
        if (result.job) {
          await resourceRepository.upsert(workspaceId, 'connector_jobs', result.job);
        }

        const [snapshot, auditEvents, connectorJobs, connectorRemediationRecords] = await Promise.all([
          store.getSnapshot(workspaceId),
          resourceRepository.list(workspaceId, 'audit_events'),
          resourceRepository.list(workspaceId, 'connector_jobs'),
          resourceRepository.list(workspaceId, 'connector_remediation_records'),
        ]);

        return jsonResponse({
          snapshot: {
            ...snapshot,
            auditEvents,
            connectorJobs: mergeRowsByExistingRecordId(snapshot.connectorJobs, connectorJobs),
            connectorRemediationRecords,
          },
          auditEvents: result.auditEvents,
          job: result.job,
          record: result.record,
        });
      }

      if (request.method === 'OPTIONS') {
        return emptyResponse();
      }

      return jsonResponse({ error: `No route for ${request.method} ${pathname}` }, 404);
    },
  };
}
