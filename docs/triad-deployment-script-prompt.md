# Prompt For Triad Deployment Script Generation

Status: handoff prompt for the three-repo integration session
Last updated: 2026-06-21
Primary SignalHub inputs:

- [SignalHub Docker Service Dependencies](./nexaos-triad-docker-service-dependencies.md)
- [NexaOS Triad Integration Test Cases](./nexaos-triad-integration-test-cases.md)
- [AgentHub Conversation Loop Contract](./contracts/agenthub-conversation-loop-v1.md)
- [SignalHub API Contract](./cognitive-os-api-contract.md)
- [NexaOS Platform Boundary And Naming](./nexaos-platform-boundary-and-naming.md)

Copy the following prompt into the triad session that can access all three
repositories.

```text
你现在是 NexaOS 三端联调部署脚本会话，可以访问 SignalHub、AgentHub、OntoCore
以及 DeliveryHub/外部项目系统相关仓库。请生成统一的本地/CI 可执行部署脚本与
docker compose 配置，用于跑通三端联调最小闭环。

目标：
1. 只部署一套共享基础设施，避免每个仓库重复启动 Postgres/Redis。
2. 为 SignalHub、AgentHub、OntoCore、DeliveryHub/项目系统分别保留独立应用服务、
   独立数据库或 schema、独立迁移入口。
3. 支持以下最小闭环：
   - SignalHub channel-sales 中 `/agent` 或 `@Agent` 触发 AgentHub
     `POST /api/executions`。
   - AgentHub 返回 201 Created + `{status:"queued"}`。
   - AgentHub 通过 `POST /api/webhooks/agenthub` 回推 `execution.replied`。
   - SignalHub 渲染线程回帖卡片，并可在同一线程继续追问。
   - OntoCore 通过
     `POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback`
     回调 SignalHub，支持签名与幂等。
   - DeliveryHub/项目系统通过
     `POST /api/workspaces/:workspaceId/commands/project-management-status-callback`
     回调 SignalHub，支持签名与幂等。
   - SignalHub worker health 与 Prometheus metrics 可被探测。

SignalHub 仓库事实：
- 路径：`apps/cognitive-os`
- Dockerfile：`apps/cognitive-os/Dockerfile`
- 镜像：默认 `${REGISTRY:-registry.lan:8088}/signalhub/cognitive-os:${TAG:-latest}`，可通过
  `REGISTRY=registry.lan:8088 TAG=latest docker compose -f apps/cognitive-os/ops/docker-compose.production.yml build` 构建。
- 生产 compose：`apps/cognitive-os/ops/docker-compose.production.yml`，已支持
  build SignalHub 镜像，并用同一镜像运行 API、db-release、outbox worker、
  connector worker；可选 `web` profile 运行构建后的前端 preview。
- 前端：`npm run dev`，Vite 默认端口 5173。
- 前端 preview：`npm run preview`，默认端口 4173，Compose `web` profile 可用。
- 后端 API：`npm run backend`，默认端口 4180。
- 生产式资源模式：`RESOURCE_REPOSITORY_MODE=postgres`。
- 数据库迁移：`npm run db:migrate`。
- Demo seed：`npm run db:seed:demo`。
- Outbox worker：`npm run worker:outbox:postgres:loop`。
- Connector worker：`npm run worker:connector:postgres:loop`。
- Jira polling 可选：`npm run jira-status-poll`。
- Integration smoke 可选：`npm run smoke:nexaos-integrations`。

SignalHub 最小环境变量：
HOST=0.0.0.0
PORT=4180
RESOURCE_REPOSITORY_MODE=postgres
DATABASE_URL=postgres://nexaos:nexaos@postgres:5432/signalhub
TENANT_ID=tenant-local
WORKSPACE_ID=default
ENTERPRISE_TENANT_ID=tenant-local
ENTERPRISE_DEFAULT_ACTOR_ID=system
REDIS_URL=redis://redis:6379

SignalHub 前端环境变量：
VITE_COGNITIVE_OS_API_BASE_URL=/
VITE_COGNITIVE_OS_WORKSPACE_ID=default
如果使用 reverse proxy 提供同源 `/api`，也可以留空或使用部署脚本约定的同源地址。
SignalHub preview 容器需要：
COGNITIVE_OS_PREVIEW_HOST=0.0.0.0
COGNITIVE_OS_PREVIEW_PORT=4173
COGNITIVE_OS_PROXY_TARGET=http://signalhub-api:4180

SignalHub -> AgentHub：
AGENTHUB_API_URL=http://agenthub:<port>
AGENTHUB_URL=http://agenthub:<port>
AGENTHUB_SERVICE_JWT=<shared service jwt or test token>
SIGNALHUB_WEBHOOK_SECRET=<secret AgentHub uses when SignalHub calls back if needed>

AgentHub -> SignalHub：
AGENTHUB_WEBHOOK_SECRET=<shared hmac secret>
SignalHub callback URL: http://signalhub-api:4180/api/webhooks/agenthub
Signature: x-agenthub-signature: v1=<HMAC_SHA256(secret, rawBody)>

OntoCore -> SignalHub：
ONTOCORE_CALLBACK_SECRET=<shared hmac secret if using NexaOS webhook fan-out layer>
KNOWLEDGE_CALLBACK_SHARED_SECRET=<shared hmac secret for backend persistence route>
Callback URL:
http://signalhub-api:4180/api/workspaces/default/commands/knowledge-platform-callback
Signature:
x-cognitive-os-signature: v1=<HMAC_SHA256(secret, "${timestamp}.${rawBody}")>
x-cognitive-os-timestamp: <timestamp>

SignalHub -> OntoCore：
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL=http://ontocore:<port>
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ID=signalhub-service
COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ROLES=viewer,knowledge_reader

DeliveryHub/项目系统 -> SignalHub：
PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET=<shared hmac secret>
Callback URL:
http://signalhub-api:4180/api/workspaces/default/commands/project-management-status-callback
Signature uses the same x-cognitive-os-signature and x-cognitive-os-timestamp
scheme as knowledge callbacks.

可选 Jira：
JIRA_BASE_URL=
JIRA_DEPLOYMENT_KIND=cloud
JIRA_PROJECT_KEY=
JIRA_EMAIL=
JIRA_API_TOKEN=
JIRA_WEBHOOK_SECRET=

共享基础设施要求：
- Postgres 16：只启动一个容器。默认建库 signalhub、agenthub、ontocore；
  不要让多个系统共用同一 schema，除非你已验证所有迁移 schema-safe。
- Redis 7：只启动一个容器。SignalHub 使用 `nexaos:webhook:seen:*` 做
  AgentHub webhook 幂等；当前无需单独 Redis。
- 可选 Prometheus/Grafana：如果启用，抓取 SignalHub
  `/api/workspaces/default/metrics`。

请在三个仓库中确认并补齐以下信息：
1. AgentHub API 端口、镜像构建命令、迁移命令、`POST /api/executions`
   鉴权头、human-input 端点状态码。
2. OntoCore API 端口、迁移命令、知识查询端点路径、callback fixture。
3. DeliveryHub/项目系统 API 端口、迁移命令、项目状态 callback fixture。
4. 三端是否都支持容器内服务名访问；如果不支持，请生成 reverse proxy。
5. CI 是否需要 healthcheck 等待脚本、数据库初始化脚本、seed 脚本和清理脚本。

请输出：
1. `docker-compose.triad.yml` 或等价 compose 拆分方案。
2. `.env.triad.example`，按 shared / signalhub / agenthub / ontocore /
   deliveryhub 分组，不写真实 secret。
3. `scripts/triad-build.sh`：构建 SignalHub/AgentHub/OntoCore/DeliveryHub
   镜像；SignalHub 使用 `apps/cognitive-os/Dockerfile`。
4. `scripts/triad-up.sh`：启动共享基础设施、建库、迁移、seed、启动服务。
5. `scripts/triad-down.sh`：停止服务，默认保留 volume；提供显式清理选项。
6. `scripts/triad-smoke.sh`：按 SignalHub
   `docs/nexaos-triad-integration-test-cases.md` 的最小顺序执行 readiness、
   trigger、reply webhook、follow-up、OntoCore callback、project callback、
   metrics/worker-health 检查。
7. 每个 smoke 步骤失败时打印：请求 URL、HTTP 状态、响应体、owner routing
   SignalHub/AgentHub/OntoCore/DeliveryHub/deploy。
8. README 片段：如何启动、如何看日志、如何重跑迁移、如何重置数据、如何替换真实
   外部服务 secret。

重要边界：
- SignalHub 是协作 UI、频道、线程、回帖卡片、sourceRefs、local receipts、
  callback/audit projection 的主场。
- AgentHub 只提供触发执行、执行状态、HITL human-input 和回推结果机器接口；
  不要在 AgentHub 部署脚本里创建协作 UI 主场。
- OntoCore 是语义、ontology、official knowledge、decision、policy、memory 的真相；
  不要让 SignalHub 迁移或写入这些 canonical tables。
- DeliveryHub/项目系统是项目执行真相；SignalHub 只存 handoff intent、receipt、
  callback projection 和 post-launch review evidence。

验收顺序：
1. 所有容器 healthcheck 通过。
2. SignalHub `GET /api/health`、`GET /api/readiness`、
   `GET /api/contracts/cognitive-os` 通过。
3. `/agent` 触发后，AgentHub 收到完整 execution input，并返回 201/queued。
4. AgentHub `execution.replied` 回推后，SignalHub 生成 threaded reply card。
5. 在卡片下追问后，SignalHub 发送第二次 execution，保留同一 channel/thread/root。
6. OntoCore callback 签名校验和幂等通过。
7. DeliveryHub/项目状态 callback 签名校验和幂等通过。
8. SignalHub worker-health 和 metrics 可访问。
```

## SignalHub Deployment Facts For Script Authors

| Item | Value |
| --- | --- |
| App root | `apps/cognitive-os` |
| API port | `4180` |
| Frontend port | `5173` |
| Shared database recommendation | Postgres cluster with separate `signalhub` database |
| Shared Redis requirement | Recommended for AgentHub webhook idempotency |
| AgentHub callback path | `/api/webhooks/agenthub` |
| OntoCore callback path | `/api/workspaces/:workspaceId/commands/knowledge-platform-callback` |
| Project callback path | `/api/workspaces/:workspaceId/commands/project-management-status-callback` |
| HITL passback path | `/api/workspaces/:workspaceId/agenthub/executions/:executionId/human-input` |
| Metrics path | `/api/workspaces/:workspaceId/metrics` |
| Worker health path | `/api/workspaces/:workspaceId/worker-health` |
