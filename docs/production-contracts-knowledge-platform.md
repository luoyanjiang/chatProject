# OntoCore 双向 Contract

## 1. 边界

OntoCore 负责稳定知识、领域本体、可靠知识抽取、正式 Opportunity、BusinessCase、Decision、ActionRequest、版本、检索、记忆、动作治理和语义审计。SignalHub 负责沟通和发现过程上下文、证据链、草案轨迹、行动意图、生产回流和复盘学习表面，并与 OntoCore 双向互动。

命名兼容：本仓库现有代码和 schema 仍使用 `KnowledgePlatform*`、`knowledge-platform-*`、`COGNITIVE_OS_KNOWLEDGE_*` 等历史名称。它们在新架构中表示 SignalHub 与 OntoCore 的集成边界，后续可通过独立迁移改名。

## 2. SignalHub -> OntoCore

所有请求必须包含：

机器可读交接物：

- Request JSON Schema: `docs/contracts/knowledge-platform-request-v1.schema.json`
- Callback JSON Schema: `docs/contracts/knowledge-platform-callback-v2.schema.json`
- Interaction Record JSON Schema: `docs/contracts/knowledge-interaction-record-v2.schema.json`
- Request example: `docs/examples/knowledge-platform-sync-intake.request.json`
- Callback example: `docs/examples/knowledge-platform-callback.ontology-conflict.json`
- Callback replay response example: `docs/examples/knowledge-platform-callback.replay-response.json`
- Interaction example: `docs/examples/knowledge-interaction-record-v2.outbound-sync.json`
- TypeScript contract: `apps/cognitive-os/src/domain/knowledgePlatformContract.ts`

```ts
interface KnowledgePlatformRequestEnvelope<T> {
  schemaVersion: 'knowledge-platform.request.v1';
  tenantId: string;
  workspaceId: string;
  operation:
    | 'searchKnowledgeContext'
    | 'resolveOntologyRefs'
    | 'detectKnowledgeGaps'
    | 'recommendReusablePatterns'
    | 'syncKnowledgeIntake'
    | 'recordInteraction';
  actor: string;
  serviceAccount?: string;
  purpose: string;
  permissionScope: string;
  sensitivity: 'public' | 'internal' | 'confidential' | 'restricted';
  idempotencyKey: string;
  occurredAt: string;
  payload: T;
}
```

操作：

- `searchKnowledgeContext`：按 query、ontologyRefs、channel/idea context 返回知识上下文。
- `resolveOntologyRefs`：把文本、对象、指标、流程映射到本体引用。
- `detectKnowledgeGaps`：识别某个 Idea、立项包、复盘中缺失的知识。
- `recommendReusablePatterns`：返回可复用业务模式、服务蓝图、实施模板。
- `syncKnowledgeIntake`：把复盘、项目交付、频道知识包同步到知识平台 intake。
- `recordInteraction`：只记录交互流水，不触发知识 intake。
- `syncKnowledgeIntake.payload.interactionRecordRef` 必须指向 SignalHub 侧的 `KnowledgeInteractionRecordV2`，方便 OntoCore 回传 `intakeAccepted/intakeRejected` 时对齐原始意图、权限范围和证据链。
- `syncKnowledgeIntake.payload.evidencePackageRefs` 用于引用立项包、项目交付文档、复盘包等证据容器；OntoCore 只按权限标签读取对应可见内容。

Reference relay 入口：`npm run knowledge-intake-sync`，对应 `server/knowledgePlatformIntakeSyncNodeService.ts`。它从环境变量读取 intake endpoint、tenant/workspace、service account、idempotency key 和 `KnowledgeIntakeSyncRequest` JSON，发送正式 `KnowledgePlatformRequestEnvelope`。若配置 `COGNITIVE_OS_KNOWLEDGE_INTAKE_SHARED_SECRET`，relay 会对 envelope body 加 HMAC 签名；无论是否签名，`Idempotency-Key` 都必须与 envelope 的 `idempotencyKey` 一致。

### 2.1 Stable Integration API Adapter

外部知识系统当前提供稳定集成 API：

- `GET /api/integrations/knowledge/contract`
- `POST /api/integrations/knowledge/project-retrospectives`
- `POST /api/integrations/knowledge/items`
- `POST /api/integrations/knowledge/sources`
- `POST /api/integrations/knowledge/query`

SignalHub 的 `knowledge-intake-sync` relay 已支持两种出站模式：

- legacy envelope：配置 `COGNITIVE_OS_KNOWLEDGE_INTAKE_ENDPOINT_URL`，发送 `KnowledgePlatformRequestEnvelope<KnowledgeIntakeSyncRequest>`。
- stable integration API：配置 `COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL`，relay 会调用外部知识系统的 `/api/integrations/knowledge/*` 端点，并使用 `x-user-id`、`x-user-roles` 认证头。

最小环境变量：

```bash
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL=http://localhost:3001
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_TARGET=items
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ID=external_pm_system
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ROLES=admin
COGNITIVE_OS_KNOWLEDGE_INTAKE_JSON='{"channelId":"channel-sales","interactionRecordRef":"knowledge-interaction-sync-review-idea-roi","evidencePackageRefs":["project-package:pip-idea-roi"],"sourceRefs":["review:idea-roi"],"ontologyRefs":["ontology:roi-proof"],"summary":"ROI 证据助手复盘产生了可复用验证模式。"}'
npm run knowledge-intake-sync
```

`COGNITIVE_OS_KNOWLEDGE_INTEGRATION_TARGET` 支持：

- `items`：默认值，把 Cognitive OS intake payload 转成 `POST /api/integrations/knowledge/items`，适合结构化决策、经验、观察和风险。
- `project-retrospectives`：把复盘 intake 转成 `POST /api/integrations/knowledge/project-retrospectives`，适合项目上线后的复盘沉淀。
- `sources`：把复盘正文或原始材料转成 `POST /api/integrations/knowledge/sources`，适合会议纪要、项目周报、事故报告和 PRD notes。

示例交接物：

- `docs/examples/knowledge-integration-items.request.json`
- `docs/examples/knowledge-integration-project-retrospective.request.json`
- `docs/examples/knowledge-integration-source.request.json`

### 2.2 Stable Integration API Read Client

Cognitive OS 也支持读取侧 integration API，用于在 Idea 调研、立项包生成和复盘分析时查询知识平台。

支持端点：

- `GET /api/integrations/knowledge/contract`
- `POST /api/integrations/knowledge/query`

Reference 入口：`npm run knowledge-query`，对应 `server/knowledgeIntegrationQueryNodeService.ts`。

示例：

```bash
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL=http://localhost:3001
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_ACTION=query
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ID=external_pm_system
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ROLES=viewer
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_QUERY='CRM Revamp 上次复盘有哪些数据迁移风险？'
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_QUERY_MODE=both
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_QUERY_MAX_ITEMS=8
npm run knowledge-query
```

`COGNITIVE_OS_KNOWLEDGE_INTEGRATION_ACTION=contract` 时只读取 contract discovery。Query 请求示例见 `docs/examples/knowledge-integration-query.request.json`。

### 2.3 SignalHub Query Gateway

产品内 Idea 调研、立项评估、频道讨论和复盘分析不应直接调用 OntoCore。SignalHub 提供统一后端网关：

```http
POST /api/workspaces/:workspaceId/knowledge-integration/query
```

请求体：

```json
{
  "actorId": "user-sales-member",
  "channelId": "channel-sales",
  "ideaId": "idea-roi",
  "projectPackageId": "pip-idea-roi",
  "query": "CRM Revamp 上次复盘有哪些数据迁移风险？",
  "mode": "both",
  "maxItems": 8
}
```

规则：

- `query` 必填；`mode` 支持 `search | ask | both`，默认 `both`；`maxItems` 必须为正数。
- scope 优先级为 `channelId -> ideaId -> projectPackageId -> workspaceId`，审计目标为 `KnowledgeInteractionRecord` 投影 `knowledge-query:{scopeId}`。
- 企业模式下先执行 `knowledge.query` 授权，频道级查询要求请求身份拥有目标频道的可读/知识查询权限。
- 后端用配置的 `COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL` 对接 OntoCore 兼容的 `/api/integrations/knowledge/query`，并用 `x-user-id`、`x-user-roles` 转发服务账号身份。
- 成功响应包含 `result`、规范化 `query`、一条 `KnowledgeInteractionRecord` 和 `knowledge.query_requested` 审计事件；拒绝访问只写 enterprise permission audit，不调用外部知识平台。

## 3. OntoCore -> SignalHub

继续使用：

```http
POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback
```

callback kinds：

- `knowledgeUpdated`
- `similarCaseFound`
- `ontologyConflictDetected`
- `knowledgeGapConfirmed`
- `patternRecommended`
- `intakeAccepted`
- `intakeRejected`
- `ontologyRefUpdated`

```ts
interface KnowledgePlatformCallbackV2 {
  schemaVersion: 'knowledge-platform.callback.v2';
  id: string;
  tenantId: string;
  workspaceId: string;
  kind: KnowledgePlatformCallbackKindV2;
  channelId?: string;
  opportunityId?: string;
  ideaId?: string;
  projectPackageId?: string;
  reviewId?: string;
  knowledgeBaseRef?: string;
  linkedKnowledgeIds: string[];
  summary: string;
  ontologyRefs: string[];
  sourceRefs: string[];
  permissionScope: string;
  sensitivity: 'public' | 'internal' | 'confidential' | 'restricted';
  occurredAt: string;
}
```

## 4. Interaction Record V2

```ts
interface KnowledgeInteractionRecordV2 {
  id: string;
  tenantId: string;
  workspaceId: string;
  direction: 'outbound_query' | 'outbound_sync' | 'inbound_callback';
  operation: string;
  sourceObjectType:
    | 'channel'
    | 'idea'
    | 'project_package'
    | 'review'
    | 'work_order'
    | 'signal'
    | 'knowledge_callback';
  sourceObjectId: string;
  channelId?: string;
  ideaId?: string;
  projectPackageId?: string;
  reviewId?: string;
  permissionScope: string;
  sensitivity: 'public' | 'internal' | 'confidential' | 'restricted';
  requestedBy: string;
  serviceAccount?: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'blocked' | 'received' | 'approved' | 'rejected' | 'synced';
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
```

当前 `KnowledgeInteractionRecord` 保留为 UI 兼容投影，后端通过 mapper 把 V2 映射到旧字段。

## 5. 安全与幂等

- 请求和 callback 都必须支持 HMAC timestamp 签名。
- 所有写入类操作必须支持 `idempotencyKey`。
- 重复 callback 返回 `idempotentReplay=true` 和原始/最近 receipt，知识平台应把它视为成功确认，不要无限重试。
- 知识平台返回内容必须携带权限标签和 source refs。
- 知识平台 callback 不能直接改变 Idea/项目状态，只能生成 Signal、Action、blocker、知识交互记录或待审批项。
