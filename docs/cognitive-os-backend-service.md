# Cognitive OS 后端服务骨架

## 当前范围

后端服务已经从前端 mock API 中拆出第一版可运行骨架，位置在 [server](../apps/cognitive-os/server)。

它现在承担这些事：

- 保存和读取 workspace snapshot。
- 承接第一批真实工作流命令：频道知识/Idea 评审、调研完成、行动审批、立项提交/批准、生产工单流转、学习回流。
- 暴露后端资源目录，帮助从 localStorage 迁移到真实资源表。
- 执行 Backend Worker cycle，统一扫描 workspace outbox 与 connector jobs，并持久化 worker run。
- 暴露 Worker 运营读模型，用于查看 backend cycle、outbox run、connector job、项目状态回写、失败重试和 dead-letter。
- 通过真实 Generic HTTP connector adapter 推送项目管理交接包。
- 提供独立知识平台回调 relay 服务，把外部知识/本体系统回调转发到 Cognitive OS command endpoint，并支持 HMAC 签名校验。
- 提供知识平台读取网关，把产品内 Idea 调研、频道讨论和复盘分析查询统一走后端 RBAC、审计和 `KnowledgeInteractionRecord` 追踪。
- 接收项目管理平台状态回写，把外部项目、任务、文档进度同步回 connector job、生产工单和复盘入口。
- 提供 AI Agent 模型配置资源和 dry-run API，按工作负载管理 provider、route、credential ref 和敏感数据策略。
- 可选使用文件型 workspace store，把原型状态持久化到本地 JSON 文件，便于后端服务重启后继续工作。

## 启动

在 `apps/cognitive-os` 下运行：

```bash
npm run backend
```

默认监听：

```text
http://127.0.0.1:4180
```

如果需要让局域网设备或反向代理访问，设置：

```text
HOST=0.0.0.0
```

可选环境变量：

```text
HOST=0.0.0.0
PORT=4180
COGNITIVE_OS_ALLOWED_ORIGINS=https://signalhub.example.com
WORKSPACE_STORE_FILE=.cognitive-os/workspaces.json
GENERIC_PM_CONNECTOR_URL=http://127.0.0.1:9000/projects
GENERIC_PM_CONNECTOR_TOKEN=optional-token
BACKEND_WORKER_INTERVAL_MS=30000
KNOWLEDGE_CALLBACK_SHARED_SECRET=optional-shared-secret
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL=http://127.0.0.1:3001
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ID=external_pm_system
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ROLES=viewer,knowledge_reader
PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET=optional-shared-secret
RESOURCE_REPOSITORY_MODE=postgres
DATABASE_URL=postgres://user:password@host:5432/cognitive_os
TENANT_ID=tenant-acme
ENTERPRISE_TENANT_ID=tenant-acme
ENTERPRISE_DEFAULT_ACTOR_ID=system
ENTERPRISE_ROLE_BINDINGS_JSON='[{"id":"rb-admin","tenantId":"tenant-acme","workspaceId":"default","principalId":"admin","principalType":"user","role":"tenant_owner","scope":{"type":"tenant","id":"tenant-acme"}}]'
LLM_OPENAI_API_KEY=optional-openai-key
LLM_QWEN_DASHSCOPE_API_KEY=optional-qwen-key
JIRA_BASE_URL=https://acme.atlassian.net
JIRA_CLOUD_ID=optional-cloud-id-for-oauth-app
JIRA_PROJECT_KEY=COPS
JIRA_EMAIL=ops@example.com
JIRA_API_TOKEN=optional-jira-api-token
JIRA_BEARER_TOKEN=optional-jira-oauth-bearer-token
```

`BACKEND_WORKER_INTERVAL_MS` 大于 0 时，Node 服务会自动定期运行 backend worker cycle；不设置时仍可用 API 手动触发。

`COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL` 会启用 `POST /api/workspaces/:workspaceId/knowledge-integration/query` 后端网关。Node 服务会用 `COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ID` 与 `COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ROLES` 作为 `x-user-id`、`x-user-roles` 调用外部知识系统的 `/api/integrations/knowledge/query`，同时在本系统写入查询审计和知识交互流水。

`ENTERPRISE_TENANT_ID` 会启用企业 RBAC。`ENTERPRISE_ROLE_BINDINGS_JSON` 是启动时 bootstrap 角色绑定数组，生产环境通常只放少量 tenant/workspace 管理员和服务账号最小权限；后续授权通过 `role_bindings` 资源表治理。未设置 `ENTERPRISE_TENANT_ID` 时，Node 服务保持本地开发的开放模式。

`RESOURCE_REPOSITORY_MODE=postgres` 会让 Node 服务使用 `PostgresResourceRepository` 读取和写入 `resource_rows`，并在关闭服务时释放 pg client。审计、outbox、connector job、role binding、service credential 和运行事实类资源会同时镜像到强类型 Postgres 表：`audit_events`、`workflow_outbox_items`、`connector_jobs`、`role_bindings`、`service_credentials`、`knowledge_interaction_records`、`workflow_outbox_worker_runs`、`backend_worker_cycles`、`agent_runtime_runs`、`project_status_polling_runs`，供运营查询、指标和审计使用。企业授权 gate 读取同一个资源仓库中的 `role_bindings`，所以 Postgres 与 snapshot 模式都能让管理员新增授权在后续请求中生效。生产迁移会安装租户/工作区 RLS policy scaffold，但不会默认启用 RLS；启用前需要确认 API 连接层会设置 `cognitive_os.tenant_id` 与 `cognitive_os.workspace_id`。`memory-resource-db` 仍用于本地文件/内存资源数据库验证，`snapshot` 是默认兼容模式。

### Secret ref 解析

前端和资源表只保存 `secret://...` 引用，明文密钥只在后端运行时通过 `server/secretResolver.ts` 解析。当前内置环境变量映射：

| Secret ref | 环境变量 |
| --- | --- |
| `secret://llm/openai-api-key` | `LLM_OPENAI_API_KEY` 或 `OPENAI_API_KEY` |
| `secret://llm/anthropic-api-key` | `LLM_ANTHROPIC_API_KEY` 或 `ANTHROPIC_API_KEY` |
| `secret://llm/google-gemini-api-key` | `LLM_GOOGLE_GEMINI_API_KEY` 或 `GEMINI_API_KEY` |
| `secret://llm/qwen-dashscope-api-key` | `LLM_QWEN_DASHSCOPE_API_KEY` 或 `DASHSCOPE_API_KEY` |
| `secret://jira/base-url` | `JIRA_BASE_URL` |
| `secret://jira/project-key` | `JIRA_PROJECT_KEY` |
| `secret://jira/email` | `JIRA_EMAIL` |
| `secret://jira/api-token` | `JIRA_API_TOKEN` |
| `secret://jira/pat` | `JIRA_PERSONAL_ACCESS_TOKEN` 或 `JIRA_PAT` |
| `secret://jira/bearer-token` | `JIRA_BEARER_TOKEN` |
| `secret://jira/webhook-secret` | `JIRA_WEBHOOK_SECRET` |

`POST /api/workspaces/:workspaceId/agent-model-routes/:routeId/dry-run` 会把 agent service credential ref 解析为运行时可用性状态，但响应只返回 `credentialRef`、`status`、`missingFields`，不会返回密钥明文。`POST /api/connectors/jira/validate` 和 `POST /api/connectors/jira/projects` 也会先把 `apiTokenRef`、`baseUrlRef`、`emailRef`、`projectKeyRef` 等字段解析成 server-only adapter config，再调用 Jira adapter。

Postgres outbox worker 可单次执行一批 due items：

```bash
DATABASE_URL=postgres://user:password@host:5432/cognitive_os \
TENANT_ID=tenant-acme \
WORKSPACE_ID=default \
OUTBOX_WORKER_ID=outbox-worker-1 \
OUTBOX_WORKER_LIMIT=25 \
OUTBOX_WORKER_LEASE_SECONDS=300 \
npm run worker:outbox:postgres
```

Postgres worker claim 会在 `workflow_outbox_items` 的 JSON 载荷中写入 `claimedBy`、`claimedAt` 和 `leaseExpiresAt`，并用 `FOR UPDATE SKIP LOCKED` 防止并发 worker 重复认领。同一租户/工作区内，`queued`、到期 `failed`、以及 `leaseExpiresAt <= now` 的过期 `running` item 都可以被认领；这避免 worker 崩溃后 running item 永久卡住。

前端默认仍使用 localStorage mock。要让前端走本机或生产后端，推荐优先使用同源 `/api` 入口，在启动 Vite 时设置：

```bash
VITE_COGNITIVE_OS_API_BASE_URL=/ \
VITE_COGNITIVE_OS_WORKSPACE_ID=default \
npm run dev
```

Vite 会把 `/api` 代理到 `COGNITIVE_OS_PROXY_TARGET`，默认指向 `http://127.0.0.1:4180`。正式环境建议继续保持前后端同源，把 `/api` 交给 Nginx、Caddy 或云 LB 反代到 Node backend；只有在前后端必须拆域时，才设置 `COGNITIVE_OS_ALLOWED_ORIGINS` 为明确白名单，而不是 `*`。

## 服务模块

| 文件 | 职责 |
| --- | --- |
| `server/workspaceStore.ts` | `MemoryWorkspaceStore`，后续替换为数据库 repository |
| `server/backendWorker.ts` | 跨 workspace 的 outbox 与 connector job 扫描执行器 |
| `server/backendService.ts` | fetch-style API handler，方便测试和 Node server 复用 |
| `server/nodeServer.ts` | Node HTTP 入口 |
| `server/connectors/genericProjectManagementAdapter.ts` | 第一个真实 Generic HTTP 项目管理 adapter |
| `server/secretResolver.ts` | 后端 secret ref 解析层，支持 agent 模型路由和 Jira adapter 的运行时 materialization |
| `server/knowledgePlatformCallbackService.ts` | 独立知识平台回调 relay，可单独部署或由知识系统调用 |

`server/workspaceStore.ts` 现在包含两个 repository：

- `MemoryWorkspaceStore`：测试和临时会话使用。
- `FileWorkspaceStore`：通过 `WORKSPACE_STORE_FILE` 保存 `{ workspaces: { [workspaceId]: snapshot } }`，适合作为数据库前的第一版持久化读写层。

## API

```text
GET  /api/health
GET  /api/readiness
GET  /api/contracts/cognitive-os
GET  /api/workspaces/:workspaceId/snapshot
PUT  /api/workspaces/:workspaceId/snapshot
PATCH /api/workspaces/:workspaceId/snapshot
GET  /api/workspaces/:workspaceId/backend-resources
POST /api/workspaces/:workspaceId/commands/action-decision
POST /api/workspaces/:workspaceId/commands/validation-experiment-action-queue
POST /api/workspaces/:workspaceId/commands/research-playbook-task-action-queue
POST /api/workspaces/:workspaceId/commands/agent-research-artifact-acceptance
POST /api/workspaces/:workspaceId/commands/channel-knowledge-packet-review
POST /api/workspaces/:workspaceId/commands/channel-idea-candidate-review
POST /api/workspaces/:workspaceId/commands/idea-research-complete
POST /api/workspaces/:workspaceId/commands/project-submit
POST /api/workspaces/:workspaceId/commands/project-approve
POST /api/workspaces/:workspaceId/commands/work-order-transition
POST /api/workspaces/:workspaceId/commands/learning-sync
POST /api/workspaces/:workspaceId/commands/learning-impact
POST /api/workspaces/:workspaceId/commands/review-knowledge-intake-sync
POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback
POST /api/workspaces/:workspaceId/commands/project-management-status-callback
POST /api/workspaces/:workspaceId/channels/:channelId/messages
POST /api/workspaces/:workspaceId/channels/:channelId/threads
POST /api/workspaces/:workspaceId/channels/:channelId/discussions
POST /api/workspaces/:workspaceId/channels/:channelId/pins
POST /api/workspaces/:workspaceId/channels/:channelId/lists/:listId/items/from-message
POST /api/workspaces/:workspaceId/channels/:channelId/canvases/:canvasId/blocks/from-discussion
GET  /api/workspaces/:workspaceId/channels/:channelId/daily-diffs
POST /api/workspaces/:workspaceId/channels/:channelId/daily-diffs
GET  /api/workspaces/:workspaceId/resources/external_scanner_jobs
GET  /api/workspaces/:workspaceId/resources/agent_model_providers
GET  /api/workspaces/:workspaceId/resources/agent_model_routes
GET  /api/workspaces/:workspaceId/resources/service_credentials
GET  /api/workspaces/:workspaceId/worker-health
GET  /api/workspaces/:workspaceId/metrics
GET  /api/workspaces/:workspaceId/audit/export
POST /api/workspaces/:workspaceId/search/answer
POST /api/workspaces/:workspaceId/agent-model-routes/:routeId/dry-run
POST /api/external-scanner/webhooks/results
GET  /api/workflow-outbox?workspaceId=:workspaceId
GET  /api/workflow-outbox/worker-runs?workspaceId=:workspaceId
POST /api/workflow-outbox/run-batch
GET  /api/backend-worker/cycles?workspaceId=:workspaceId
POST /api/backend-worker/run-cycle
POST /api/connectors/generic/projects
POST /api/connectors/jira/validate
POST /api/connectors/jira/projects
POST /api/workspaces/:workspaceId/connectors/jira/status-polling-runs
POST /api/connector-jobs/:jobId/run
```

`/api/health` 用于活性检查，返回后端资源模式和生产迁移清单；`/api/readiness` 用于部署就绪检查，返回 workspace store、resource repository、企业 RBAC、Generic/Jira/Plane connector 的配置状态。readiness 只做本地轻量检查，不访问外部平台，也不返回 token、api key、PAT 等密钥明文。

频道消息写入支持 `{ actorId, content, kind?, replyToMessageId?, sharedPost? }`。引用回复只能指向同频道内已有消息；后端会把被引用作者和内容预览固化到新消息中，便于审计、知识抽取和复盘回放。`sharedPost` 用于分享帖子或链接，包含标题、URL 和可选来源标签，并以 `kind=shared_post` 追加到频道消息流。

频道协作和工作产物也有专用命令入口：线程、讨论、置顶项、`lists/:listId/items/from-message` 和 `canvases/:canvasId/blocks/from-discussion` 都按频道权限授权，写入 normalized resources，并返回包含权威 snapshot、领域对象、审计事件和 mutation receipt 的响应。List item 命令 body 为 `{ actorId, messageId }`，用于把某条频道消息幂等沉淀到用户选中的 List；Canvas block 命令 body 为 `{ actorId, discussionId }`，用于把某个频道讨论幂等沉淀为选定 Canvas 的 decision block。

命令接口会复用前端同一套领域命令，写回 snapshot，并返回：

```json
{
  "snapshot": {},
  "auditEvent": {},
  "effects": [],
  "outboxItems": []
}
```

第一批命令 body：

```json
{
  "channelId": "channel-sales",
  "decision": "approve",
  "actor": "销售负责人"
}
```

```json
{
  "channelId": "channel-sales",
  "decision": "accept",
  "actor": "销售负责人"
}
```

```json
{
  "ideaId": "idea-roi",
  "actor": "销售负责人",
  "card": {
    "id": "experiment-validation-dossier-idea-roi-1",
    "dossierId": "validation-dossier-idea-roi",
    "hypothesisId": "hyp-idea-roi-asm-2",
    "title": "验证假设：销售能稳定记录审批结果",
    "method": "围绕预算审批阶段推进率设计小范围试点。",
    "successMetric": "预算审批阶段推进率",
    "status": "proposed"
  }
}
```

```json
{
  "ideaId": "idea-roi",
  "actor": "AI 研究员",
  "task": {
    "id": "research-task-ird-idea-roi-1970-01-01-market-landscape-research",
    "playbookId": "business-feasibility-deep-dive",
    "skillId": "market-landscape-research",
    "skillName": "市场格局研究",
    "title": "市场格局研究：行业化 ROI 证明材料",
    "summary": "把市场规模、竞争格局、客户细分和增长驱动拆成可审查的商业机会证据。",
    "ownerRole": "AI 研究员",
    "priority": "P1",
    "riskLevel": "L1",
    "sourceRoutes": [],
    "inputRefs": ["idea:idea-roi", "research-playbook:business-feasibility-deep-dive"],
    "outputRefs": [],
    "acceptanceCriteria": ["TAM/SAM/SOM", "竞争定位"],
    "requiresHumanApproval": false
  }
}
```

该命令会生成 `ActionItem.origin.type = ResearchPlaybookTask`，保留 `researchTaskId`、`playbookId`、`skillId` 和 `sourceRefs`，并通过 normalized resource mutation batch 写入 `actions`、`workflow_outbox_items`、`audit_events` 和幂等 receipt。重复点击或重试返回 `idempotentReplay`，不会重复写 action 或 outbox。

生成的 outbox 为 `kind=agent_run`、`sourceType=ActionItem`、`targetSystem=agent-runtime`。Backend worker 批次成功消费后，会把该调研任务物化为 `AgentRuntimeRun`，其 `inputRefs` 会包含 `research-task:*`、`research-playbook:*`、`idea-research-dossier:*` 等引用，并写入 `outputSummary` 与 `researchArtifacts`。每个产物包含 task/playbook/skill id、摘要、发现、证据引用、风险信号、下一步人工动作和置信度；同时 worker 会把来源 `ActionItem` 标记为 `Completed`，写入 `research_playbook_task.action_completed` 审计事件。Idea 调研页和后台运营面板可直接看到调研任务、Playbook、技能 id、调研行动状态和执行产物。

```json
{
  "ideaId": "idea-roi",
  "runId": "agent-run-research-playbook-task-market",
  "actor": "销售负责人",
  "artifact": {
    "id": "research-artifact-market",
    "taskId": "research-task-market",
    "playbookId": "business-feasibility-deep-dive",
    "skillId": "market-landscape-research",
    "title": "市场格局研究：行业化 ROI 证明材料",
    "summary": "已完成市场格局研究，形成可复核的商业机会判断。",
    "findings": ["市场格局研究已形成结构化结论。"],
    "evidenceRefs": ["idea:idea-roi", "external-scan-digest:channel-sales"],
    "riskSignals": ["风险等级 L1"],
    "nextActions": ["人工复核调研结论与证据引用。"],
    "confidence": 0.82
  }
}
```

该命令会把 Agent 调研产物采纳为 Idea 判断材料，写入 `ideas.evidence` 与 `ideas.risks`，并通过 normalized resource mutation batch 持久化 `ideas`、`audit_events` 和幂等 receipt。重复采纳同一 `artifact.id` 会返回 `idempotentReplay`，不会重复生成证据或风险。

```json
{
  "ideaId": "idea-roi",
  "actor": "产品负责人"
}
```

```json
{
  "actionId": "action-3",
  "decision": "approve",
  "actor": "channel-admin"
}
```

```json
{
  "ideaId": "idea-roi",
  "actor": "project-owner"
}
```

```json
{
  "ideaId": "idea-roi",
  "actor": "project-admin",
  "targetSystem": "generic"
}
```

```json
{
  "ideaId": "idea-roi",
  "workOrderId": "work-order-pip-idea-roi-task-knowledge-knowledge-budget-approval",
  "transition": "start",
  "actor": "ai-worker"
}
```

```json
{
  "ideaId": "idea-roi",
  "learningEntryId": "learning-work-order-pip-idea-roi-task-knowledge-knowledge-budget-approval",
  "actor": "knowledge-admin"
}
```

外部扫描 reference worker 可在 `apps/cognitive-os` 下运行：

```bash
npm run external-scanner
```

可选环境变量：

```text
COGNITIVE_OS_BACKEND_URL=http://127.0.0.1:4180
COGNITIVE_OS_WORKSPACE_ID=default
COGNITIVE_OS_TENANT_ID=tenant-acme
COGNITIVE_OS_SCANNER_SERVICE_ACCOUNT_ID=svc-external-scanner
```

企业模式下，`COGNITIVE_OS_SCANNER_SERVICE_ACCOUNT_ID` 会作为 `x-cognitive-os-service-account-id` 发送到信息源读取、任务读取和结果回调接口。该服务账号需要在目标 workspace 上显式授予 `scanner.source_manage`、`scanner.job_run` 和 `scanner.result_ingest`。

知识平台回调 relay 可在 `apps/cognitive-os` 下运行：

```bash
npm run knowledge-callback
```

可选环境变量：

```text
COGNITIVE_OS_BACKEND_URL=http://127.0.0.1:4180
COGNITIVE_OS_WORKSPACE_ID=default
COGNITIVE_OS_KNOWLEDGE_ACTOR="Knowledge OS"
COGNITIVE_OS_KNOWLEDGE_SERVICE_ACCOUNT_ID=svc-knowledge-platform
KNOWLEDGE_CALLBACK_SHARED_SECRET=optional-shared-secret
COGNITIVE_OS_KNOWLEDGE_CALLBACK_JSON='{"id":"callback-gap-roi","kind":"knowledgeGapConfirmed","channelId":"channel-sales","summary":"知识库确认 ROI 证明仍缺少行业样本。","ontologyRefs":["ontology:roi-proof"],"sourceRefs":["idea:idea-roi"],"occurredAt":"2026-05-24T08:00:00.000Z"}'
```

不提供 `COGNITIVE_OS_KNOWLEDGE_CALLBACK_JSON` 时，relay 会生成一个默认 `knowledgeGapConfirmed` 回调，便于联调。

如果后端设置了 `KNOWLEDGE_CALLBACK_SHARED_SECRET`，知识平台回调必须带：

```text
x-cognitive-os-timestamp: 2026-05-24T08:01:00.000Z
x-cognitive-os-signature: v1=<hex hmac sha256 over "timestamp.body">
```

企业模式下，relay 会把 `COGNITIVE_OS_KNOWLEDGE_SERVICE_ACCOUNT_ID` 作为 `x-cognitive-os-service-account-id`，该服务账号需要 `knowledge.approve_callback`。

重复的 knowledge callback 会按 callback id 命中幂等重放，返回 `idempotentReplay: true`，不会重复生成 Signal、审批 outbox 或资源写入批次。

复盘知识包出站同步 relay 可在 `apps/cognitive-os` 下运行：

```bash
npm run knowledge-intake-sync
```

常用环境变量：

```text
COGNITIVE_OS_KNOWLEDGE_INTAKE_ENDPOINT_URL=https://knowledge.example.com/api/intake
COGNITIVE_OS_TENANT_ID=tenant-acme
COGNITIVE_OS_WORKSPACE_ID=default
COGNITIVE_OS_KNOWLEDGE_INTAKE_ACTOR="Cognitive OS"
COGNITIVE_OS_KNOWLEDGE_INTAKE_SERVICE_ACCOUNT_ID=svc-cognitive-os-knowledge
COGNITIVE_OS_KNOWLEDGE_INTAKE_SHARED_SECRET=optional-outbound-shared-secret
COGNITIVE_OS_KNOWLEDGE_INTAKE_SYNC_IDEMPOTENCY_KEY=knowledge-sync:tenant-acme:default:review:idea-roi
COGNITIVE_OS_KNOWLEDGE_INTAKE_JSON='{"channelId":"channel-sales","interactionRecordRef":"knowledge-interaction-sync-review-idea-roi","evidencePackageRefs":["project-package:pip-idea-roi","review:review-idea-roi"],"sourceRefs":["review:idea-roi"],"ontologyRefs":["ontology:roi-proof"],"summary":"ROI 证据助手复盘产生了可复用验证模式。"}'
```

relay 会发送 `KnowledgePlatformRequestEnvelope.operation=syncKnowledgeIntake`，同时带 `Idempotency-Key`、可选 HMAC 签名和 `serviceAccount` 字段。知识平台完成 intake 后，可通过 `intakeAccepted/intakeRejected` callback 回写 Cognitive OS。

项目管理平台状态回写 body：

```json
{
  "actor": "plane-webhook",
  "callback": {
    "id": "pm-status-idea-roi-1",
    "targetSystem": "plane",
    "projectPackageId": "pip-idea-roi",
    "externalProjectId": "plane-project-roi",
    "status": "needs_review",
    "summary": "Plane 已完成上线任务，进入复盘。",
    "occurredAt": "2026-05-24T09:10:00.000Z",
    "externalItemStatuses": [
      {
        "externalKey": "pip-idea-roi-task-metric-1",
        "externalId": "plane-item-1",
        "status": "done"
      }
    ],
    "externalDocumentIds": [
      {
        "externalKey": "pip-idea-roi-page-project-brief",
        "externalId": "plane-page-1"
      }
    ]
  }
}
```

`status` 支持 `created`、`in_progress`、`launched`、`measuring`、`needs_review`、`blocked`、`failed`。任务状态支持 `todo`、`in_progress`、`done`、`blocked`。

项目管理状态 relay 可在 `apps/cognitive-os` 下运行：

```bash
npm run pm-status-callback
```

可选环境变量：

```text
COGNITIVE_OS_BACKEND_URL=http://127.0.0.1:4180
COGNITIVE_OS_WORKSPACE_ID=default
COGNITIVE_OS_PM_ACTOR="Plane Webhook"
COGNITIVE_OS_PM_TARGET_SYSTEM=plane
COGNITIVE_OS_PM_PROJECT_PACKAGE_ID=pip-idea-roi
COGNITIVE_OS_PM_EXTERNAL_PROJECT_ID=plane-project-roi
COGNITIVE_OS_PM_SERVICE_ACCOUNT_ID=svc-project-management-webhook
PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET=optional-shared-secret
COGNITIVE_OS_PM_STATUS_CALLBACK_JSON='{"id":"pm-status-idea-roi-1","targetSystem":"plane","projectPackageId":"pip-idea-roi","externalProjectId":"plane-project-roi","status":"needs_review","occurredAt":"2026-05-24T09:10:00.000Z"}'
```

如果后端设置了 `PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET`，项目管理状态回写同样必须带 `x-cognitive-os-timestamp` 与 `x-cognitive-os-signature`。企业模式下，relay 会把 `COGNITIVE_OS_PM_SERVICE_ACCOUNT_ID` 作为 `x-cognitive-os-service-account-id`，该服务账号需要 `connector.sync_callback`。重复 status callback 会按 callback id 命中幂等重放。

Jira 没有配置 webhook 或 webhook 不稳定时，可使用 JQL polling fallback worker：

```bash
npm run jira-status-poll
```

常用环境变量：

```text
COGNITIVE_OS_BACKEND_URL=http://127.0.0.1:4180
COGNITIVE_OS_WORKSPACE_ID=default
COGNITIVE_OS_PM_PROJECT_PACKAGE_ID=pip-idea-roi
COGNITIVE_OS_PM_EXTERNAL_PROJECT_ID=COPS-1
COGNITIVE_OS_JIRA_LAST_SYNC_AT=2026-05-25T09:00:00.000Z
COGNITIVE_OS_JIRA_POLLING_SERVICE_ACCOUNT_ID=svc-jira-poller
PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET=optional-shared-secret
JIRA_DEPLOYMENT_KIND=cloud
JIRA_AUTH_MODE=api_token
JIRA_BASE_URL=https://acme.atlassian.net
JIRA_CLOUD_ID=optional-cloud-id-for-oauth-app
JIRA_PROJECT_KEY=COPS
JIRA_EMAIL=ops@example.com
JIRA_API_TOKEN=optional-jira-api-token
JIRA_BEARER_TOKEN=optional-jira-oauth-bearer-token
JIRA_SOURCE_ID_FIELD=customfield_12000
```

worker 会执行 `project = <projectKey> AND labels in ("cognitive-os") AND updated >= "<lastSyncAt>"`，把 Jira issue 状态映射为标准 `ProjectManagementStatusCallback`，再调用 Cognitive OS 的 project-management status callback 命令。CLI 输出包含 `nextSyncAt`，所有回写成功时推进到本轮最大 `occurredAt`；若存在回写失败则保持 `lastSyncAt`，方便调度器保守重试。企业模式下，`COGNITIVE_OS_JIRA_POLLING_SERVICE_ACCOUNT_ID` 会作为 `x-cognitive-os-service-account-id` 发送，服务账号需要 `connector.sync_callback`。每轮 polling 结束还会调用 `POST /api/workspaces/:workspaceId/connectors/jira/status-polling-runs`，带上每轮唯一的 `idempotency-key`，写入 `project_management.status_polling_run` 审计事件，记录 callback 数、成功/失败数和游标推进结果。

`GET /api/workspaces/:workspaceId/worker-operations` 同时返回原始运营资源行和后端计算好的 `overview`，方便前端、运维控制台或告警系统共用同一套口径。前端在 backend 模式下会优先展示后端 `overview`，本地模式才回退到页面内实时投影。`overview.workflowRunSummary` 汇总 Workflow Builder 运行数、状态分布、可重试数量、等待外部回执数量、最近运行和 `attentionRuns`，其中 `attentionRuns` 会给 operator 标出下一步动作：收集用户输入、记录外部回执、重试运行或检查失败原因。

`GET /api/workspaces/:workspaceId/worker-health` 返回面向部署探针和告警系统的轻量健康摘要：`ok/status`、workflow outbox、connector worker、NexaOS AgentHub/OntoCore integration、project status polling、approvals component 状态、队列/死信/重试计数和前 5 个 failure signals。`components.nexaosIntegration` 汇总 AgentHub queued/retrying/dead-letter/failed、HITL pending、OntoCore callback/replay/review card，以及 Slack/Jira fan-out failed 数。企业模式下需要 `audit.read` on `audit:worker-health:{workspaceId}`。该接口授权成功后始终返回 JSON，由 body 中的 `ok/status` 表达 worker 健康，避免把 API 服务可用性和业务队列健康混在同一个 HTTP 状态码里。

`GET /api/workspaces/:workspaceId/audit/export` 使用独立的 `audit.export` 权限边界导出审计事件，和普通 `audit.read` 区分。企业模式下会先写入本次允许或拒绝的 `enterprise.permission_*` 审计事件，再返回 `cognitive-os.audit-export.v1` JSON 包，包含 `exportedBy`、`exportedAt`、`tenantId/workspaceId`、`eventCount`、`pagination` 和当前页 `events`。查询参数支持 `actor`、`action`、`targetType`、`from`、`to`、`limit`、`cursor`，并支持 `governance=work_artifact`、`governanceSeverity=info|review|restricted`、`governanceExportEligibility=blocked|review_required|eligible`、`governanceLegalHold=recommended|not_recommended` 导出 Canvas/List 治理发现审计行；还支持 `integration=agenthub|ontocore|slack_fanout|jira_fanout` 导出 NexaOS 集成运营切片。该过滤只基于 SignalHub-local audit rows，不替代企业 DLP/eDiscovery、AgentHub runtime 或 OntoCore semantic truth 系统。

`POST /api/workspaces/:workspaceId/search/answer` 生成权限感知的 SignalHub 搜索回答。请求体为 `{ actorId?, query, visibleChannelIds, selectedChannelId?, maxResults? }`。企业模式下，后端会对 `visibleChannelIds` 逐一执行 `channel.read` 授权，返回裁剪后的 `effectiveVisibleChannelIds`；如果没有任何请求频道被允许，会在生成隐藏候选 trace 前返回 403。响应包含可见 `results`、带引用和 permission trace 的 `answer`、`requestedVisibleChannelIds`、`effectiveVisibleChannelIds`，以及 `search.answer_generated` 的 `auditEventDraft`。该端点不直接写入搜索审计，后续运营动作需要通过显式审计写入路径持久化。

审计导出支持服务端过滤与分页：`actor` 做大小写不敏感包含匹配，`action`、`targetType` 做精确匹配，`from/to` 按 `createdAt` ISO 时间过滤；`limit` 默认 100，最大 500，`cursor` 是当前匹配结果集的 offset-style 游标。响应中的 `pagination.totalMatchingEvents` 表示过滤后的总条数，`returnedEvents` 表示本页条数，`nextCursor` 为下一页游标或 `null`。审计事件保留 repository 当前的最新优先顺序，便于运营人员先检查最新权限和系统动作。

`GET /api/workspaces/:workspaceId/metrics` 返回 `text/plain; version=0.0.4` 的 Prometheus 指标，口径与 worker operations overview 相同。当前指标包括：

- `cognitive_os_worker_health{health=...}`
- `cognitive_os_workflow_outbox_items{status=...}`
- `cognitive_os_workflow_outbox_retry_due`
- `cognitive_os_workflow_outbox_dead_letters`
- `cognitive_os_worker_stale_count`
- `cognitive_os_worker_active_leases`
- `cognitive_os_workflow_worker_failed_runs`
- `cognitive_os_workflow_worker_retry_scheduled`
- `cognitive_os_workflow_worker_latest_queue_depth`
- `cognitive_os_approval_queue_depth`
- `cognitive_os_connector_jobs{target_system=...,status=...}`
- `cognitive_os_connector_worker_active_leases`
- `cognitive_os_connector_worker_failed_runs`
- `cognitive_os_connector_worker_stale_count`
- `cognitive_os_project_status_polling_runs`
- `cognitive_os_project_status_polling_failures`
- `cognitive_os_project_status_latest_polling_run_timestamp_seconds`
- `cognitive_os_nexaos_agenthub_operations{status=...}`
- `cognitive_os_nexaos_ontocore_operations{kind=...}`
- `cognitive_os_nexaos_ontocore_fanout{target=...,status=...}`
- `cognitive_os_failure_signals`
- `cognitive_os_authorization_denied_total`

资源写入运营口径会把每个 mutation receipt 提升为 `resourceMutationAuditTrail`，除状态、失败步骤、幂等 replay 次数外，还包含 `affectedResources`，例如 `actions:action-experiment-...` 与 `audit_events:audit-...`。验证实验加入行动队列后，`overview.validationExperimentSummary` 会按 Suggested、NeedsHuman、Running/Approved、Blocked、Completed 汇总；Playbook 调研任务进入行动队列后，`overview.researchPlaybookTaskSummary` 用同一套状态桶汇总，让运营人员能区分待调研、运行中、阻塞和已完成的 AI 调研行动。Agent Runtime 行会显示结构化产物数量和 `outputSummary`，便于从运营页快速判断执行是否产出了可复核结论。

后台运营视图会把项目状态回写聚合为 `syncedProjects`、`readyForReview`、`blockedOrFailed`、`waitingForCallback`、`callbackOverdue`、`pollingRuns`、`pollingFailures`、`latestPollingRunAt`、工单完成度和文档同步率；同时保留项目级明细，显示外部项目、目标系统、工单/文档进度、复盘就绪状态、阻塞原因和下一步动作。阻塞或失败的回写会进入统一 failure signals，由项目交接管理员处理。已同步到外部项目管理系统但超过 24 小时没有收到状态 callback 的项目，会被标记为 `waiting_for_callback`，下一步动作为催办状态回写，并把 Worker 运营健康度提升到 `attention`。

`POST /api/workflow-outbox/run-batch` body：

```json
{
  "workspaceId": "ws-1",
  "triggeredBy": "backend-worker"
}
```

`POST /api/backend-worker/run-cycle` body：

```json
{
  "triggeredBy": "ops-scheduler",
  "workspaceIds": ["ws-1", "ws-2"]
}
```

`workspaceIds` 为空时会从 workspace store 枚举全部已知 workspace。返回值包含本轮扫描 ID、触发者、workspace 数、outbox 处理数、connector job 成功/失败数，以及每个 workspace 的处理统计。Backend worker 自动执行 connector job 时，会把本轮 `triggeredBy` 写入 `ProjectManagementConnectorReceipt.requestedBy`，让运营面板、外部系统回执和审计链路能追到具体 worker 或服务账号。

`GET /api/backend-worker/cycles?workspaceId=ws-1` 返回当前 workspace 保存的 backend worker cycle history。前端 Worker 运营页会把它与 Workflow Outbox、worker run、connector job、dead-letter 和失败重试信号合并成一个运营视图。

`POST /api/connectors/generic/projects` body 使用现有 `ProjectManagementConnectorRequest`：

```json
{
  "id": "connector-request-adapter-generic-handoff-pipeline-pip-idea-roi",
  "targetSystem": "generic",
  "idempotencyKey": "generic:handoff-pipeline-pip-idea-roi:4:4",
  "method": "POST",
  "endpoint": "/connectors/generic/projects",
  "attempt": 1,
  "body": {
    "project": {
      "key": "pip-idea-roi",
      "name": "行业化 ROI 证明材料"
    },
    "items": []
  }
}
```

Generic adapter 会向 `GENERIC_PM_CONNECTOR_URL` 发起真实 HTTP POST：

- header `content-type: application/json`
- header `idempotency-key: <request.idempotencyKey>`
- 可选 header `authorization: Bearer <GENERIC_PM_CONNECTOR_TOKEN>`
- body 为 `request.body`

成功响应推荐：

```json
{
  "externalProjectId": "remote-project-42",
  "externalItemIds": [
    {
      "externalKey": "task-1",
      "externalId": "remote-item-1"
    }
  ]
}
```

非 2xx 会返回 failed receipt；未配置 `GENERIC_PM_CONNECTOR_URL` 会返回 blocked receipt。

`POST /api/connector-jobs/:jobId/run` 会从当前 workspace 找到已排队的 connector job 和 request，调用真实 Generic adapter，并返回：

```json
{
  "snapshot": {},
  "job": {},
  "receipt": {},
  "auditEvent": {}
}
```

当 Generic adapter 返回 accepted receipt 时，后端会把对应 `handoffStatuses[jobKey]` 标记为 `sent`，前端 backend mode 会直接用返回的 snapshot 刷新连接器作业页。

## 后续替换点

第一阶段只使用内存 store。真实部署时建议按这个顺序替换：

1. 将 `FileWorkspaceStore` 的 JSON 文件替换为数据库 repository。
2. `PUT /snapshot` 改成 command + event log 写入，snapshot 只作为读模型。
3. `run-cycle` 接入持久任务队列或 Temporal/队列型 workflow runtime。
4. Generic adapter 固化为通用 webhook connector；随后再实现 Linear/Jira/飞书专用 adapter。
