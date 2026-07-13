import { existsSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCognitiveOsBackendService, type CognitiveOsBackendServiceOptions } from './backendService';
import { runCognitiveOsBackendWorkerCycle } from './backendWorker';
import {
  FileResourceDatabaseAdapter,
  MemoryResourceDatabaseAdapter,
  SnapshotSeededResourceDatabaseRepository,
} from './resourceDatabaseAdapter';
import { createPgMigrationClient, type PostgresMigrationNodeClient } from './postgresMigrationNodeService';
import { PostgresResourceRepository } from './postgresResourceRepository';
import type { CognitiveOsResourceRepository } from './resourceRepository';
import { FileWorkspaceStore, MemoryWorkspaceStore, type WorkspaceStore } from './workspaceStore';
import { handleNexaosWebhookRequest, type NexaosWebhookConfig } from './nexaosWebhooks';
import {
  type AssistantServiceConfig,
  handleAssistantApiRequest,
  matchAssistantStreamExecutionId,
  pipeAssistantExecutionStream,
} from './assistantService';
import {
  type AssistantConversationStore,
  MemoryAssistantConversationStore,
  PostgresAssistantConversationStore,
} from './assistantConversationStore';
import { createInProcessRealtimeBus, type RealtimeBus, type RealtimeEvent } from './realtimeBus';
import {
  matchRealtimeDirectMessageWorkspaceId,
  matchRealtimePresenceWorkspaceId,
  matchRealtimeStreamWorkspaceId,
  matchRealtimeTypingWorkspaceId,
  startRealtimeStream,
} from './realtimeStream';
import { createInMemoryPresenceRegistry, type PresenceStatus } from './presenceRegistry';

export type CognitiveOsNodeResourceRepositoryMode = 'snapshot' | 'memory-resource-db' | 'postgres';

export interface CognitiveOsNodeServerOptions {
  host?: string;
  agentHubServiceJwt?: string;
  agentHubUrl?: string;
  port?: number;
  genericEndpointUrl?: string;
  genericAuthToken?: string;
  githubWebhookSecret?: string;
  connectPostgresClient?: (databaseUrl: string) => Promise<PostgresMigrationNodeClient>;
  databaseUrl?: string;
  enterpriseAccess?: CognitiveOsBackendServiceOptions['enterpriseAccess'];
  jiraApiToken?: string;
  jiraAuthMode?: 'api_token' | 'oauth_app' | 'pat';
  jiraBaseUrl?: string;
  jiraBearerToken?: string;
  jiraCloudId?: string;
  jiraDeploymentKind?: 'cloud' | 'data_center';
  jiraEmail?: string;
  jiraPersonalAccessToken?: string;
  jiraProjectKey?: string;
  jiraWebhookSecret?: string;
  knowledgeCallbackSharedSecret?: string;
  knowledgeIntegrationBaseUrl?: string;
  knowledgeIntegrationUserId?: string;
  knowledgeIntegrationUserRoles?: string[];
  openAiApiKey?: string;
  openAiBaseUrl?: string;
  openAiChatCompletionsUrl?: string;
  openAiModel?: string;
  planeBaseUrl?: string;
  planeWorkspaceSlug?: string;
  planeApiKey?: string;
  projectManagementCallbackSharedSecret?: string;
  signalHubWebhookSecret?: string;
  slackBotToken?: string;
  slackChannelId?: string;
  now?: () => string;
  /**
   * Phase 10：注入自定义实时总线（如 Redis pub/sub 版）以支持多实例横向扩展。
   * 缺省用进程内实现（单实例/开发）。见 `redisRealtimeBus.ts` 的 `resolveRealtimeBus`。
   */
  realtimeBus?: RealtimeBus;
  store?: WorkspaceStore;
  workerIntervalMs?: number;
  workerTriggeredBy?: string;
  postgresTenantId?: string;
  workspaceStoreFile?: string;
  resourceDatabaseFile?: string;
  resourceDatabaseAdapter?: MemoryResourceDatabaseAdapter;
  resourceRepository?: CognitiveOsResourceRepository;
  resourceRepositoryMode?: CognitiveOsNodeResourceRepositoryMode;
  /** NexaOS: OntoCore callback HMAC secret (x-cognitive-os-signature) */
  ontocoreCallbackSecret?: string;
  /** NexaOS: Slack channel for ontology review notifications */
  slackDefaultChannel?: string;
  /** NexaOS: AgentHub HMAC secret for forwarding high-certainty signals */
  agentHubWebhookSecret?: string;
  /** NexaOS: AgentHub API base URL for forwarding signals */
  agentHubApiUrl?: string;
}

export interface CognitiveOsServerRuntime {
  host: string;
  port: number;
  server: ReturnType<typeof createServer>;
  close: () => Promise<void>;
}

const readRequestBody = async (request: IncomingMessage): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];

    request.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });
    request.on('end', () => {
      resolve(Buffer.concat(chunks));
    });
    request.on('error', reject);
  });

const resolveResourceRepositoryMode = (value?: string): CognitiveOsNodeResourceRepositoryMode =>
  value === 'memory-resource-db' || value === 'postgres' ? value : 'snapshot';

const parseEnterpriseRoleBindings = (value?: string): NonNullable<CognitiveOsBackendServiceOptions['enterpriseAccess']>['roleBindings'] => {
  if (!value?.trim()) {
    return [];
  }

  const parsed = JSON.parse(value) as unknown;

  if (!Array.isArray(parsed)) {
    throw new Error('ENTERPRISE_ROLE_BINDINGS_JSON must be a JSON array.');
  }

  return parsed as NonNullable<CognitiveOsBackendServiceOptions['enterpriseAccess']>['roleBindings'];
};

const resolveEnterpriseAccess = (
  configured?: CognitiveOsBackendServiceOptions['enterpriseAccess'],
): CognitiveOsBackendServiceOptions['enterpriseAccess'] => {
  if (configured) {
    return configured;
  }

  const tenantId = process.env.ENTERPRISE_TENANT_ID;

  if (!tenantId?.trim()) {
    return undefined;
  }

  return {
    defaultActorId: process.env.ENTERPRISE_DEFAULT_ACTOR_ID,
    roleBindings: parseEnterpriseRoleBindings(process.env.ENTERPRISE_ROLE_BINDINGS_JSON),
    tenantId,
  };
};

const parseKnowledgeIntegrationUserRoles = (value?: string) =>
  (value ?? 'viewer')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const parseLocalEnvValue = (value: string) => {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }

  return trimmed;
};

const loadLocalEnvFile = (filePath: string) => {
  if (!existsSync(filePath)) {
    return;
  }

  const content = readFileSync(filePath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const normalizedLine = line.trim();
    if (!normalizedLine || normalizedLine.startsWith('#')) {
      continue;
    }

    const separatorIndex = normalizedLine.indexOf('=');
    if (separatorIndex <= 0) {
      continue;
    }

    const key = normalizedLine.slice(0, separatorIndex).trim();
    if (!key || process.env[key]) {
      continue;
    }

    process.env[key] = parseLocalEnvValue(normalizedLine.slice(separatorIndex + 1));
  }
};

const loadCognitiveOsLocalEnv = () => {
  const serverDir = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    join(process.cwd(), '.env.local'),
    join(process.cwd(), '.env'),
    join(process.cwd(), '..', '..', '.env.local'),
    join(process.cwd(), '..', '..', '.env'),
    join(serverDir, '..', '.env.local'),
    join(serverDir, '..', '.env'),
    join(serverDir, '..', '..', '..', '.env.local'),
    join(serverDir, '..', '..', '..', '.env'),
  ];

  for (const filePath of Array.from(new Set(candidates))) {
    loadLocalEnvFile(filePath);
  }
};

const parseAllowedOrigins = (value?: string) => {
  const normalized = value?.trim();

  if (!normalized) {
    return undefined;
  }

  if (normalized === '*') {
    return ['*'];
  }

  return normalized
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

const appendVaryHeader = (value: string | null, token: string) => {
  if (!value?.trim()) {
    return token;
  }

  const parts = value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  return parts.includes(token) ? parts.join(', ') : [...parts, token].join(', ');
};

const applyConfiguredCorsHeaders = (
  headers: Headers,
  requestOrigin: string | undefined,
  allowedOrigins?: string[],
) => {
  if (!allowedOrigins?.length || allowedOrigins.includes('*')) {
    return;
  }

  headers.set('vary', appendVaryHeader(headers.get('vary'), 'Origin'));

  if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
    headers.set('access-control-allow-origin', requestOrigin);
    return;
  }

  headers.delete('access-control-allow-origin');
};

export async function startCognitiveOsServer(options: CognitiveOsNodeServerOptions = {}) {
  loadCognitiveOsLocalEnv();

  const host = options.host ?? process.env.HOST ?? process.env.COGNITIVE_OS_HOST ?? '127.0.0.1';
  const port = options.port ?? Number(process.env.PORT ?? 4180);
  const allowedOrigins = parseAllowedOrigins(process.env.COGNITIVE_OS_ALLOWED_ORIGINS);
  const workspaceStoreFile = options.workspaceStoreFile ?? process.env.WORKSPACE_STORE_FILE;
  const store: WorkspaceStore = options.store ?? (workspaceStoreFile
    ? new FileWorkspaceStore({ filePath: workspaceStoreFile })
    : new MemoryWorkspaceStore());
  const now = options.now;
  const genericConnector = {
    endpointUrl: options.genericEndpointUrl ?? process.env.GENERIC_PM_CONNECTOR_URL,
    authToken: options.genericAuthToken ?? process.env.GENERIC_PM_CONNECTOR_TOKEN,
  };
  const planeConnector = {
    baseUrl: options.planeBaseUrl ?? process.env.PLANE_BASE_URL,
    workspaceSlug: options.planeWorkspaceSlug ?? process.env.PLANE_WORKSPACE_SLUG,
    apiKey: options.planeApiKey ?? process.env.PLANE_API_KEY,
  };
  const jiraConnector = {
    apiToken: options.jiraApiToken ?? process.env.JIRA_API_TOKEN,
    authMode: options.jiraAuthMode ?? (process.env.JIRA_AUTH_MODE as 'api_token' | 'oauth_app' | 'pat' | undefined),
    baseUrl: options.jiraBaseUrl ?? process.env.JIRA_BASE_URL,
    bearerToken: options.jiraBearerToken ?? process.env.JIRA_BEARER_TOKEN,
    cloudId: options.jiraCloudId ?? process.env.JIRA_CLOUD_ID,
    deploymentKind:
      options.jiraDeploymentKind ?? (process.env.JIRA_DEPLOYMENT_KIND as 'cloud' | 'data_center' | undefined),
    email: options.jiraEmail ?? process.env.JIRA_EMAIL,
    personalAccessToken: options.jiraPersonalAccessToken ?? process.env.JIRA_PERSONAL_ACCESS_TOKEN,
    projectKey: options.jiraProjectKey ?? process.env.JIRA_PROJECT_KEY,
    webhookSecret: options.jiraWebhookSecret ?? process.env.JIRA_WEBHOOK_SECRET,
  };
  const agentHub = {
    baseUrl: options.agentHubUrl ?? process.env.AGENTHUB_URL,
    serviceJwt: options.agentHubServiceJwt ?? process.env.AGENTHUB_SERVICE_JWT,
    webhookSecret: options.signalHubWebhookSecret ?? process.env.SIGNALHUB_WEBHOOK_SECRET,
  };
  const slackFanout = {
    botToken: options.slackBotToken ?? process.env.SLACK_BOT_TOKEN,
    channelId: options.slackChannelId ?? process.env.SLACK_CHANNEL_ID,
  };
  const knowledgeCallbackSharedSecret =
    options.knowledgeCallbackSharedSecret ?? process.env.KNOWLEDGE_CALLBACK_SHARED_SECRET;
  const githubWebhookSecret = options.githubWebhookSecret ?? process.env.GITHUB_WEBHOOK_SECRET;
  const knowledgeIntegrationBaseUrl =
    options.knowledgeIntegrationBaseUrl ??
    process.env.COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL ??
    process.env.KNOWLEDGE_PLATFORM_INTEGRATION_BASE_URL ??
    process.env.KNOWLEDGE_PLATFORM_BASE_URL;
  const knowledgeIntegration = {
    auth: {
      roles:
        options.knowledgeIntegrationUserRoles ??
        parseKnowledgeIntegrationUserRoles(process.env.COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ROLES),
      userId: options.knowledgeIntegrationUserId ?? process.env.COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ID ?? 'external_pm_system',
    },
    baseUrl: knowledgeIntegrationBaseUrl,
  };
  const ontocore = {
    baseUrl: process.env.ONTOCORE_URL,
    serviceToken: process.env.ONTOCORE_SERVICE_JWT,
  };
  const projectManagementCallbackSharedSecret =
    options.projectManagementCallbackSharedSecret ?? process.env.PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET;
  const openAiDocumentAgent = {
    apiKey: options.openAiApiKey ?? process.env.OPENAI_API_KEY,
    baseUrl: options.openAiBaseUrl ?? process.env.OPENAI_BASE_URL,
    chatCompletionsUrl:
      options.openAiChatCompletionsUrl ??
      process.env.DOCUMENT_AGENT_CHAT_COMPLETIONS_URL ??
      process.env.OPENAI_CHAT_COMPLETIONS_URL,
    model: options.openAiModel ?? process.env.OPENAI_MODEL,
  };
  const enterpriseAccess = resolveEnterpriseAccess(options.enterpriseAccess);
  const resourceRepositoryMode = resolveResourceRepositoryMode(
    options.resourceRepositoryMode ?? process.env.RESOURCE_REPOSITORY_MODE,
  );
  const resourceDatabaseFile = options.resourceDatabaseFile ?? process.env.RESOURCE_DATABASE_FILE;
  const databaseUrl = options.databaseUrl ?? process.env.DATABASE_URL;
  const postgresTenantId = options.postgresTenantId ?? process.env.TENANT_ID ?? 'default';
  let postgresClient: PostgresMigrationNodeClient | undefined;
  if (!options.resourceRepository && resourceRepositoryMode === 'postgres') {
    if (!databaseUrl) {
      throw new Error('DATABASE_URL is required when RESOURCE_REPOSITORY_MODE=postgres.');
    }

    postgresClient = await (options.connectPostgresClient ?? createPgMigrationClient)(databaseUrl);
  }
  const resourceRepository =
    options.resourceRepository ??
    (resourceRepositoryMode === 'postgres'
      ? postgresClient
        ? new PostgresResourceRepository({
            client: postgresClient,
            now,
            tenantId: postgresTenantId,
          })
        : undefined
      : resourceRepositoryMode === 'memory-resource-db'
        ? new SnapshotSeededResourceDatabaseRepository({
            adapter:
              options.resourceDatabaseAdapter ??
              (resourceDatabaseFile
                ? new FileResourceDatabaseAdapter({ filePath: resourceDatabaseFile, now })
                : new MemoryResourceDatabaseAdapter({ now })),
            store,
          })
        : undefined);
  // Phase 1 消息实时投递：进程内事件总线。消息 create 后经 realtimePublish 扇出，
  // SSE 通道（/api/workspaces/:id/realtime/stream）推给订阅的其他客户端。
  // 多实例部署时把此处换成 Redis pub/sub 版即可横向扩展（见 realtimeBus.ts）。
  // Phase 10：优先用注入的实时总线（Redis 版可多实例扇出），否则进程内实现。
  const realtimeBus: RealtimeBus = options.realtimeBus ?? createInProcessRealtimeBus();
  // Phase 3 在线状态：内存 presence 注册表（心跳 + TTL 过期）。多实例换 Redis。
  const presenceRegistry = createInMemoryPresenceRegistry();
  const nowMs = () => (now ? new Date(now()).getTime() : Date.now());
  const buildPresenceEvent = (workspaceId: string): RealtimeEvent => ({
    type: 'presence',
    workspaceId,
    payload: { presence: presenceRegistry.snapshot(workspaceId, nowMs()) },
    emittedAt: now ? now() : new Date().toISOString(),
  });

  const service = createCognitiveOsBackendService({
    agentHub,
    store,
    genericConnector,
    enterpriseAccess,
    githubWebhookSecret,
    jiraConnector,
    knowledgeCallbackSharedSecret,
    knowledgeIntegration,
    ontocore,
    openAiDocumentAgent,
    planeConnector,
    projectManagementCallbackSharedSecret,
    slackFanout,
    now,
    resourceRepository,
    realtimePublish: (event) => realtimeBus.publish(event),
  });

  const nexaosWebhookConfig: NexaosWebhookConfig = {
    githubWebhookSecret: options.githubWebhookSecret ?? process.env.GITHUB_WEBHOOK_SECRET,
    ontocoreCallbackSecret:
      options.ontocoreCallbackSecret ??
      process.env.ONTOCORE_CALLBACK_SECRET ??
      knowledgeCallbackSharedSecret,
    slackBotToken: options.slackBotToken ?? process.env.SLACK_BOT_TOKEN,
    slackDefaultChannel: options.slackDefaultChannel ?? process.env.SLACK_DEFAULT_CHANNEL ?? '#nexaos-ontology',
    agentHubWebhookSecret: options.agentHubWebhookSecret ?? process.env.AGENTHUB_WEBHOOK_SECRET,
    agentHubApiUrl: options.agentHubApiUrl ?? process.env.AGENTHUB_API_URL,
    jiraConnector: {
      baseUrl: jiraConnector.baseUrl,
      email: jiraConnector.email,
      apiToken: jiraConnector.apiToken,
      projectKey: jiraConnector.projectKey,
    },
  };

  // 个人工作区 AI 助理会话持久化仓（P1）：postgres 模式用真库，否则 memory 兜底（本地/演示）。
  // 会话是按 actor 的个人私有数据，独立于工作区快照，故不进 resourceRepository。
  const assistantConversationStore: AssistantConversationStore =
    resourceRepositoryMode === 'postgres' && postgresClient
      ? new PostgresAssistantConversationStore({ client: postgresClient, tenantId: postgresTenantId, now })
      : new MemoryAssistantConversationStore({ now });

  // 个人工作区 AI 助理 BFF 配置：复用已有 AgentHub 接入凭证（AGENTHUB_API_URL/URL + SERVICE_JWT）。
  const assistantConfig: AssistantServiceConfig = {
    agentHubApiUrl: options.agentHubApiUrl ?? process.env.AGENTHUB_API_URL ?? agentHub.baseUrl,
    agentHubServiceJwt: agentHub.serviceJwt,
    store: assistantConversationStore,
  };

  const workerIntervalMs =
    options.workerIntervalMs ?? Number(process.env.BACKEND_WORKER_INTERVAL_MS ?? 0);
  let workerCyclePromise: Promise<unknown> | undefined;
  let workerTimer: ReturnType<typeof setInterval> | undefined;
  const runScheduledWorkerCycle = () => {
    if (workerCyclePromise) {
      return;
    }

    workerCyclePromise = runCognitiveOsBackendWorkerCycle({
      store,
      resourceRepository,
      agentHub: {
        baseUrl: agentHub.baseUrl,
        serviceJwt: agentHub.serviceJwt,
      },
      genericConnector,
      jiraConnector,
      planeConnector,
      now,
      triggeredBy: options.workerTriggeredBy ?? 'backend-interval-worker',
    })
      .catch((error: unknown) => {
        console.error('Cognitive OS backend worker cycle failed', error);
      })
      .finally(() => {
        workerCyclePromise = undefined;
      });
  };
  const server = createServer(async (incoming, outgoing) => {
    const body = await readRequestBody(incoming);
    const requestBody = body.length > 0 ? new Uint8Array(body) : undefined;
    const request = new Request(`http://${incoming.headers.host ?? `${host}:${port}`}${incoming.url ?? '/'}`, {
      method: incoming.method,
      headers: incoming.headers as HeadersInit,
      body: requestBody,
    });

    // AI 助理 SSE 流式：必须在下面的 arrayBuffer 缓冲路径之前拦截，直写原始 outgoing 管道透传，
    // 否则无限流会卡在 response.arrayBuffer() 永不返回。
    const assistantStreamId = matchAssistantStreamExecutionId(incoming.method, new URL(request.url).pathname);
    if (assistantStreamId) {
      const abortController = new AbortController();
      const abortOnClose = () => abortController.abort();
      incoming.on('close', abortOnClose);
      try {
        await pipeAssistantExecutionStream({
          request,
          executionId: assistantStreamId,
          config: assistantConfig,
          outgoing,
          abortSignal: abortController.signal,
        });
      } finally {
        incoming.off('close', abortOnClose);
      }
      return;
    }

    // Phase 1 实时投递：SSE 长连接必须在 arrayBuffer 缓冲路径之前拦截，直写原始管道。
    const realtimeWorkspaceId = matchRealtimeStreamWorkspaceId(
      incoming.method,
      new URL(request.url).pathname,
    );
    if (realtimeWorkspaceId) {
      const requestOrigin = typeof incoming.headers.origin === 'string' ? incoming.headers.origin : undefined;
      // EventSource 跨源需要 CORS：配置了 allowlist 则按其放行，否则回显来源（dev）。
      if (allowedOrigins?.includes('*')) {
        outgoing.setHeader('access-control-allow-origin', '*');
      } else if (requestOrigin && (!allowedOrigins?.length || allowedOrigins.includes(requestOrigin))) {
        outgoing.setHeader('access-control-allow-origin', requestOrigin);
        outgoing.setHeader('access-control-allow-credentials', 'true');
        outgoing.setHeader('vary', appendVaryHeader(outgoing.getHeader('vary') as string | null, 'Origin'));
      }
      // 私信定向投递需要知道本连接属于哪个用户：从 ?userId= 取（前端订阅时带上）。
      const streamViewerUserId = new URL(request.url).searchParams.get('userId') ?? undefined;
      startRealtimeStream({
        bus: realtimeBus,
        workspaceId: realtimeWorkspaceId,
        outgoing,
        viewerUserId: streamViewerUserId,
        onClose: (cb) => incoming.on('close', cb),
        // 连接即下发当前 presence 快照，新客户端不必等下一次变化。
        initialEvents: [buildPresenceEvent(realtimeWorkspaceId)],
      });
      return;
    }

    // Phase 3 在线状态心跳：记录心跳，在场状态变化时广播最新 presence 快照。
    const presenceWorkspaceId = matchRealtimePresenceWorkspaceId(incoming.method, new URL(request.url).pathname);
    if (presenceWorkspaceId) {
      const parsed = (await request.json().catch(() => null)) as
        | { userId?: string; status?: PresenceStatus }
        | null;
      const responseHeaders = new Headers({ 'content-type': 'application/json' });
      applyConfiguredCorsHeaders(
        responseHeaders,
        typeof incoming.headers.origin === 'string' ? incoming.headers.origin : undefined,
        allowedOrigins,
      );
      if (!parsed?.userId) {
        outgoing.statusCode = 400;
        responseHeaders.forEach((value, key) => outgoing.setHeader(key, value));
        outgoing.end(JSON.stringify({ error: 'userId is required' }));
        return;
      }
      const status: PresenceStatus = parsed.status === 'away' ? 'away' : 'online';
      const { changed } = presenceRegistry.heartbeat(presenceWorkspaceId, parsed.userId, status, nowMs());
      if (changed) {
        realtimeBus.publish(buildPresenceEvent(presenceWorkspaceId));
      }
      outgoing.statusCode = 200;
      responseHeaders.forEach((value, key) => outgoing.setHeader(key, value));
      outgoing.end(JSON.stringify({ ok: true }));
      return;
    }

    // Phase 3 正在输入：把 typing 事件广播给同 workspace 的其他客户端（不落库、易逝）。
    const typingWorkspaceId = matchRealtimeTypingWorkspaceId(incoming.method, new URL(request.url).pathname);
    if (typingWorkspaceId) {
      const parsed = (await request.json().catch(() => null)) as
        | { userId?: string; userName?: string; channelId?: string; isTyping?: boolean }
        | null;
      const responseHeaders = new Headers({ 'content-type': 'application/json' });
      applyConfiguredCorsHeaders(
        responseHeaders,
        typeof incoming.headers.origin === 'string' ? incoming.headers.origin : undefined,
        allowedOrigins,
      );
      if (!parsed?.userId || !parsed.channelId) {
        outgoing.statusCode = 400;
        responseHeaders.forEach((value, key) => outgoing.setHeader(key, value));
        outgoing.end(JSON.stringify({ error: 'userId and channelId are required' }));
        return;
      }
      realtimeBus.publish({
        type: 'typing',
        workspaceId: typingWorkspaceId,
        channelId: parsed.channelId,
        payload: {
          userId: parsed.userId,
          userName: parsed.userName,
          channelId: parsed.channelId,
          isTyping: parsed.isTyping !== false,
        },
        emittedAt: now ? now() : new Date().toISOString(),
      });
      outgoing.statusCode = 200;
      responseHeaders.forEach((value, key) => outgoing.setHeader(key, value));
      outgoing.end(JSON.stringify({ ok: true }));
      return;
    }

    // Phase 2b 私信实时中继：把一条私信记录扇给会话对端（targetUserIds 定向，不落库；
    // 客户端各自持久到快照）。会话为工作区内共享的角色会话，targetUserIds 缺省则广播。
    const directMessageWorkspaceId = matchRealtimeDirectMessageWorkspaceId(
      incoming.method,
      new URL(request.url).pathname,
    );
    if (directMessageWorkspaceId) {
      const parsed = (await request.json().catch(() => null)) as
        | { record?: { id?: string; conversationId?: string; channelId?: string }; targetUserIds?: string[] }
        | null;
      const responseHeaders = new Headers({ 'content-type': 'application/json' });
      applyConfiguredCorsHeaders(
        responseHeaders,
        typeof incoming.headers.origin === 'string' ? incoming.headers.origin : undefined,
        allowedOrigins,
      );
      if (!parsed?.record?.id || !parsed.record.conversationId) {
        outgoing.statusCode = 400;
        responseHeaders.forEach((value, key) => outgoing.setHeader(key, value));
        outgoing.end(JSON.stringify({ error: 'record.id and record.conversationId are required' }));
        return;
      }
      realtimeBus.publish({
        type: 'direct-message',
        workspaceId: directMessageWorkspaceId,
        channelId: parsed.record.channelId,
        targetUserIds:
          Array.isArray(parsed.targetUserIds) && parsed.targetUserIds.length > 0
            ? parsed.targetUserIds
            : undefined,
        payload: parsed.record,
        emittedAt: now ? now() : new Date().toISOString(),
      });
      outgoing.statusCode = 200;
      responseHeaders.forEach((value, key) => outgoing.setHeader(key, value));
      outgoing.end(JSON.stringify({ ok: true }));
      return;
    }

    const webhookResponse = await handleNexaosWebhookRequest(request.clone(), nexaosWebhookConfig);
    if (webhookResponse) {
      outgoing.statusCode = webhookResponse.status;
      webhookResponse.headers.forEach((value, key) => {
        outgoing.setHeader(key, value);
      });
      outgoing.end(Buffer.from(await webhookResponse.arrayBuffer()));
      return;
    }

    // AI 助理 JSON 路由（/api/assistant/*，非流式）：命中即返回 Response，交由下方统一的
    // CORS + 发送路径处理；未命中返回 null，透传给 service.handle。
    const assistantResponse = await handleAssistantApiRequest(request.clone(), assistantConfig);
    const response = assistantResponse ?? (await service.handle(request));
    const responseHeaders = new Headers(response.headers);

    applyConfiguredCorsHeaders(
      responseHeaders,
      typeof incoming.headers.origin === 'string' ? incoming.headers.origin : undefined,
      allowedOrigins,
    );

    outgoing.statusCode = response.status;
    responseHeaders.forEach((value, key) => {
      outgoing.setHeader(key, value);
    });
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  });

  await new Promise<void>((resolve) => {
    server.listen(port, host, resolve);
  });
  const address = server.address();
  const listeningPort = address && typeof address !== 'string' ? address.port : port;

  if (workerIntervalMs > 0) {
    workerTimer = setInterval(runScheduledWorkerCycle, workerIntervalMs);
    workerTimer.unref?.();
  }

  // Phase 3 在线状态：周期性清理过期 presence，并给受影响工作区广播最新快照（离线扩散）。
  const presenceSweepTimer = setInterval(() => {
    const expired = presenceRegistry.sweepExpired(nowMs());
    const affectedWorkspaces = new Set(expired.map((item) => item.workspaceId));
    for (const workspaceId of affectedWorkspaces) {
      realtimeBus.publish(buildPresenceEvent(workspaceId));
    }
  }, 15_000);
  presenceSweepTimer.unref?.();

  return {
    host,
    port: listeningPort,
    server,
    close: async () => {
      if (workerTimer) {
        clearInterval(workerTimer);
      }
      clearInterval(presenceSweepTimer);

      await workerCyclePromise?.catch(() => undefined);

      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });
      await postgresClient?.end?.();
    },
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const runtime = await startCognitiveOsServer();
  console.log(`Cognitive OS backend listening on http://${runtime.host}:${runtime.port}`);
}
